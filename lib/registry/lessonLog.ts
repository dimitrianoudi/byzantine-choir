import { REGISTRY_DEPARTMENTS, getDepartmentDefinition } from "@/lib/registry/config";
import {
  RegistryValidationError,
  getRegistryDepartment,
  getSheetsClient,
  isDemoMode,
  quoteSheetTitle,
  readableGoogleError,
  spreadsheetId,
} from "@/lib/registry/googleSheets";
import {
  LESSON_LOG_HEADERS,
  LESSON_LOG_RANGE,
  LESSON_LOG_SHEET_TITLE,
  changedLessonLogFields,
  findLessonLogRowNumber,
  lessonLogEntryToRow,
  lessonLogRowToEntry,
  normalizeLessonLogText,
  parseLessonLogValues,
  toPublicLessonLogEntries,
} from "@/lib/registry/lessonLogRows";
import type {
  LessonLogEntry,
  PublicLessonLogEntry,
  RegistryActor,
} from "@/lib/registry/types";

export class LessonLogConflictError extends Error {
  constructor() {
    super(
      "Το μάθημα άλλαξε από άλλον χρήστη. Ανανεώστε τη σελίδα πριν αποθηκεύσετε ξανά.",
    );
    // Shares the 409 mapping in registryApiError.
    this.name = "RegistryRevisionConflictError";
  }
}

const demoLessonLog = new Map<string, LessonLogEntry>();

function sheetRange(range: string) {
  return `${quoteSheetTitle(LESSON_LOG_SHEET_TITLE)}!${range}`;
}

async function lessonLogTabExists() {
  try {
    const response = await getSheetsClient().spreadsheets.get({
      spreadsheetId: spreadsheetId(),
      fields: "sheets.properties.title",
    });
    return (response.data.sheets || []).some(
      (sheet) => sheet.properties?.title === LESSON_LOG_SHEET_TITLE,
    );
  } catch (error) {
    throw readableGoogleError(error);
  }
}

// Creates the tab with its header row on the first save.
async function ensureLessonLogTab() {
  if (await lessonLogTabExists()) return;
  try {
    const sheets = getSheetsClient();
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId: spreadsheetId(),
      requestBody: {
        requests: [
          {
            addSheet: {
              properties: {
                title: LESSON_LOG_SHEET_TITLE,
                gridProperties: { frozenRowCount: 1 },
              },
            },
          },
        ],
      },
    });
    await sheets.spreadsheets.values.update({
      spreadsheetId: spreadsheetId(),
      range: sheetRange("A1:F1"),
      valueInputOption: "RAW",
      requestBody: { values: [LESSON_LOG_HEADERS] },
    });
  } catch (error) {
    throw readableGoogleError(error);
  }
}

async function readLessonLogValues(): Promise<unknown[][]> {
  if (!(await lessonLogTabExists())) return [];
  try {
    const response = await getSheetsClient().spreadsheets.values.get({
      spreadsheetId: spreadsheetId(),
      range: sheetRange(LESSON_LOG_RANGE),
      valueRenderOption: "FORMATTED_VALUE",
      dateTimeRenderOption: "FORMATTED_STRING",
    });
    return response.data.values || [];
  } catch (error) {
    throw readableGoogleError(error);
  }
}

export async function getLessonLogEntries(): Promise<LessonLogEntry[]> {
  if (isDemoMode()) return [...demoLessonLog.values()];
  return parseLessonLogValues(await readLessonLogValues());
}

export async function getDepartmentLessonLog(departmentId: string) {
  const entries = await getLessonLogEntries();
  return entries.filter((entry) => entry.departmentId === departmentId);
}

export async function getPublicLessonLogEntries(): Promise<
  PublicLessonLogEntry[]
> {
  const entries = await getLessonLogEntries();
  return toPublicLessonLogEntries(entries, (departmentId) =>
    REGISTRY_DEPARTMENTS.some((department) => department.id === departmentId),
  );
}

export type SaveLessonLogInput = {
  departmentId: string;
  date: string;
  summary: string;
  notes: string;
  expectedUpdatedAt: string | null;
  actor: RegistryActor;
};

function assertNoConflict(
  existing: LessonLogEntry | null,
  expectedUpdatedAt: string | null,
) {
  const currentStamp = existing?.updatedAt || null;
  if (currentStamp !== expectedUpdatedAt) {
    throw new LessonLogConflictError();
  }
}

export async function saveLessonLogEntry(input: SaveLessonLogInput) {
  if (!getDepartmentDefinition(input.departmentId)) {
    throw new RegistryValidationError("Άγνωστο τμήμα.");
  }

  // The lesson must exist in this department's schedule and not be a holiday.
  const department = await getRegistryDepartment(input.departmentId);
  const lesson = department.lessons.find(
    (item) => item.date === input.date,
  );
  if (!lesson) {
    throw new RegistryValidationError(
      "Η ημερομηνία δεν αντιστοιχεί σε μάθημα του τμήματος.",
    );
  }
  if (lesson.isHoliday) {
    throw new RegistryValidationError(
      "Στις αργίες δεν καταγράφεται μάθημα.",
    );
  }

  const summary = normalizeLessonLogText(input.summary);
  const notes = normalizeLessonLogText(input.notes);
  const draft = {
    departmentId: input.departmentId,
    date: input.date,
    summary,
    notes,
    updatedAt: new Date().toISOString(),
    updatedBy: input.actor.email,
  } satisfies LessonLogEntry;

  if (isDemoMode()) {
    const key = `${input.departmentId}:${input.date}`;
    const existing = demoLessonLog.get(key) ?? null;
    assertNoConflict(existing, input.expectedUpdatedAt);
    if (!existing && !summary && !notes) {
      throw new RegistryValidationError("Γράψτε τουλάχιστον ένα πεδίο.");
    }
    demoLessonLog.set(key, draft);
    return {
      entry: draft,
      changedFields: changedLessonLogFields(existing, draft),
    };
  }

  await ensureLessonLogTab();
  const values = await readLessonLogValues();
  const rowNumber = findLessonLogRowNumber(
    values,
    input.departmentId,
    input.date,
  );
  const existing = rowNumber
    ? lessonLogRowToEntry(values[rowNumber - 1])
    : null;
  assertNoConflict(existing, input.expectedUpdatedAt);
  if (!existing && !summary && !notes) {
    throw new RegistryValidationError("Γράψτε τουλάχιστον ένα πεδίο.");
  }

  // RAW keeps the text literal, so a cell starting with "=" is stored as text.
  try {
    const sheets = getSheetsClient();
    const row = [lessonLogEntryToRow(draft)];
    if (rowNumber) {
      await sheets.spreadsheets.values.update({
        spreadsheetId: spreadsheetId(),
        range: sheetRange(`A${rowNumber}:F${rowNumber}`),
        valueInputOption: "RAW",
        requestBody: { values: row },
      });
    } else {
      await sheets.spreadsheets.values.append({
        spreadsheetId: spreadsheetId(),
        range: sheetRange("A1:F1"),
        valueInputOption: "RAW",
        insertDataOption: "INSERT_ROWS",
        requestBody: { values: row },
      });
    }
  } catch (error) {
    throw readableGoogleError(error);
  }

  return {
    entry: draft,
    changedFields: changedLessonLogFields(existing, draft),
  };
}
