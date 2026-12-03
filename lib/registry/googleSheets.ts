import { google } from "googleapis";
import {
  REGISTRY_DEPARTMENTS,
  findDepartmentDefinition,
  getDepartmentDefinition,
} from "@/lib/registry/config";
import { buildDemoDepartment, buildDemoDepartments } from "@/lib/registry/demo";
import {
  attendanceStatusToSheetValue,
  parseDepartmentSheet,
} from "@/lib/registry/parser";
import type {
  AttendanceChange,
  AttendanceStatus,
  RegistryDepartment,
} from "@/lib/registry/types";

const DEFAULT_REGISTRY_SPREADSHEET_ID =
  "1T-P-DfuM59mJs7qtd7Wc3MMKeviXu58gc2aQZ2wSW1I";

export class RegistryConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RegistryConfigurationError";
  }
}

export class RegistryValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RegistryValidationError";
  }
}

export class RegistryRevisionConflictError extends Error {
  constructor() {
    super(
      "Οι παρουσίες άλλαξαν στο Google Sheet. Ανανεώστε τη σελίδα πριν αποθηκεύσετε ξανά.",
    );
    this.name = "RegistryRevisionConflictError";
  }
}

function requiredEnv(name: string) {
  const value = process.env[name];
  if (!value) {
    throw new RegistryConfigurationError(
      `Λείπει η ρύθμιση ${name} για το Google Sheet.`,
    );
  }
  return value;
}

export function isDemoMode() {
  return process.env.REGISTRY_DEMO_MODE === "1";
}

let sheetsSingleton: ReturnType<typeof google.sheets> | null = null;

export function getSheetsClient() {
  if (sheetsSingleton) return sheetsSingleton;
  const rawKey = requiredEnv("GCAL_PRIVATE_KEY");
  const privateKey = rawKey.includes("\\n")
    ? rawKey.replace(/\\n/g, "\n")
    : rawKey;
  const auth = new google.auth.JWT({
    email: requiredEnv("GCAL_CLIENT_EMAIL"),
    key: privateKey,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
  sheetsSingleton = google.sheets({ version: "v4", auth });
  return sheetsSingleton;
}

export function spreadsheetId() {
  return (
    process.env.GSHEETS_REGISTRY_ID || DEFAULT_REGISTRY_SPREADSHEET_ID
  );
}

export function quoteSheetTitle(title: string) {
  return `'${title.replace(/'/g, "''")}'`;
}

export function readableGoogleError(error: unknown) {
  const candidate = error as {
    code?: number;
    response?: { data?: { error?: { message?: string; status?: string } } };
    message?: string;
  };
  const message =
    candidate.response?.data?.error?.message || candidate.message || "";
  if (message.includes("Sheets API") && message.includes("disabled")) {
    return new RegistryConfigurationError(
      "Το Google Sheets API δεν είναι ακόμη ενεργοποιημένο στο Google Cloud project.",
    );
  }
  if (candidate.code === 403) {
    return new RegistryConfigurationError(
      "Το service account δεν έχει πρόσβαση στο Google Sheet.",
    );
  }
  if (candidate.code === 404) {
    return new RegistryConfigurationError(
      "Το Google Sheet του μητρώου δεν βρέθηκε.",
    );
  }
  return error;
}

async function listDepartmentSheetTitles() {
  try {
    const response = await getSheetsClient().spreadsheets.get({
      spreadsheetId: spreadsheetId(),
      fields: "sheets.properties(title,index)",
    });
    return (response.data.sheets || [])
      .map((sheet) => sheet.properties?.title)
      .filter((title): title is string => !!title);
  } catch (error) {
    throw readableGoogleError(error);
  }
}

async function readDepartmentByTitle(
  departmentId: string,
  sheetTitle: string,
) {
  const definition = getDepartmentDefinition(departmentId);
  if (!definition) {
    throw new RegistryConfigurationError("Άγνωστο τμήμα.");
  }
  try {
    const response = await getSheetsClient().spreadsheets.values.get({
      spreadsheetId: spreadsheetId(),
      range: `${quoteSheetTitle(sheetTitle)}!A1:ZZ`,
      valueRenderOption: "FORMATTED_VALUE",
      dateTimeRenderOption: "FORMATTED_STRING",
    });
    return parseDepartmentSheet(
      definition,
      sheetTitle,
      response.data.values || [],
    );
  } catch (error) {
    if (error instanceof Error && error.name === "RegistrySheetFormatError") {
      throw error;
    }
    throw readableGoogleError(error);
  }
}

async function departmentTitleMap() {
  const titles = await listDepartmentSheetTitles();
  const result = new Map<string, string>();
  for (const title of titles) {
    const definition = findDepartmentDefinition(title);
    if (definition) result.set(definition.id, title);
  }
  return result;
}

const demoOverrides = new Map<string, AttendanceStatus>();

function demoDepartment(departmentId: string) {
  const definition = getDepartmentDefinition(departmentId);
  if (!definition) throw new RegistryConfigurationError("Άγνωστο τμήμα.");
  const department = buildDemoDepartment(definition);
  for (const student of department.students) {
    for (const lesson of department.lessons) {
      const key = `${departmentId}:${student.id}:${lesson.id}`;
      if (demoOverrides.has(key)) {
        student.attendance[lesson.id] = demoOverrides.get(key) ?? null;
      }
    }
  }
  department.revision = `${department.revision}-${demoOverrides.size}`;
  return department;
}

export async function getRegistryDepartments() {
  if (isDemoMode()) {
    return buildDemoDepartments().map((department) => {
      const current = demoDepartment(department.id);
      return current;
    });
  }
  const titleMap = await departmentTitleMap();
  const departments = await Promise.all(
    REGISTRY_DEPARTMENTS.map(async (definition) => {
      const title = titleMap.get(definition.id);
      if (!title) {
        throw new RegistryConfigurationError(
          `Δεν βρέθηκε καρτέλα Google Sheet για το τμήμα «${definition.name}».`,
        );
      }
      return readDepartmentByTitle(definition.id, title);
    }),
  );
  return departments.sort((left, right) => left.order - right.order);
}

export async function getRegistryDepartment(departmentId: string) {
  if (isDemoMode()) return demoDepartment(departmentId);
  const titleMap = await departmentTitleMap();
  const title = titleMap.get(departmentId);
  const definition = getDepartmentDefinition(departmentId);
  if (!definition) throw new RegistryConfigurationError("Άγνωστο τμήμα.");
  if (!title) {
    throw new RegistryConfigurationError(
      `Δεν βρέθηκε καρτέλα Google Sheet για το τμήμα «${definition.name}».`,
    );
  }
  return readDepartmentByTitle(departmentId, title);
}

export async function updateDepartmentAttendance(
  departmentId: string,
  expectedRevision: string,
  changes: AttendanceChange[],
): Promise<RegistryDepartment> {
  const current = await getRegistryDepartment(departmentId);
  if (current.revision !== expectedRevision) {
    throw new RegistryRevisionConflictError();
  }

  const studentMap = new Map(
    current.students.map((student) => [student.id, student]),
  );
  const lessonMap = new Map(
    current.lessons.map((lesson) => [lesson.id, lesson]),
  );

  if (isDemoMode()) {
    for (const change of changes) {
      if (!studentMap.has(change.studentId) || !lessonMap.has(change.lessonId)) {
        throw new RegistryConfigurationError(
          "Η επιλεγμένη παρουσία δεν βρέθηκε.",
        );
      }
      demoOverrides.set(
        `${departmentId}:${change.studentId}:${change.lessonId}`,
        change.status,
      );
    }
    return demoDepartment(departmentId);
  }

  const data = changes.map((change) => {
    const student = studentMap.get(change.studentId);
    const lesson = lessonMap.get(change.lessonId);
    if (!student || !lesson) {
      throw new RegistryConfigurationError(
        "Η επιλεγμένη παρουσία δεν βρέθηκε.",
      );
    }
    return {
      range: `${quoteSheetTitle(current.sheetTitle)}!${lesson.columnLetter}${student.sheetRow}`,
      values: [[attendanceStatusToSheetValue(change.status)]],
    };
  });

  try {
    await getSheetsClient().spreadsheets.values.batchUpdate({
      spreadsheetId: spreadsheetId(),
      requestBody: {
        valueInputOption: "USER_ENTERED",
        data,
      },
    });
  } catch (error) {
    throw readableGoogleError(error);
  }
  return getRegistryDepartment(departmentId);
}
