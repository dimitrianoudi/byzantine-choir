// Pure helpers for the lesson log sheet tab. No runtime imports so that the
// node test runner can load this module directly.
import type {
  LessonLogEntry,
  PublicLessonLogEntry,
} from "@/lib/registry/types";

export const LESSON_LOG_SHEET_TITLE = "Ημερολόγιο Μαθημάτων";

export const LESSON_LOG_HEADERS = [
  "Τμήμα",
  "Ημερομηνία",
  "Τι κάναμε",
  "Σημειώσεις",
  "Ενημερώθηκε",
  "Από",
];

export const LESSON_LOG_RANGE = "A1:F";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function normalizeLessonLogText(value: string) {
  return value.replace(/\r\n?/g, "\n").trim();
}

// Header rows and blank rows fail the date check and are skipped.
export function lessonLogRowToEntry(row: unknown[]): LessonLogEntry | null {
  const cell = (index: number) => String(row[index] ?? "").trim();
  const departmentId = cell(0);
  const date = cell(1);
  if (!departmentId || !ISO_DATE.test(date)) return null;
  return {
    departmentId,
    date,
    summary: normalizeLessonLogText(String(row[2] ?? "")),
    notes: normalizeLessonLogText(String(row[3] ?? "")),
    updatedAt: cell(4),
    updatedBy: cell(5),
  };
}

export function parseLessonLogValues(values: unknown[][]) {
  const entries: LessonLogEntry[] = [];
  for (const row of values) {
    const entry = lessonLogRowToEntry(row);
    if (entry) entries.push(entry);
  }
  return entries;
}

// Returns the 1-based sheet row number, or null when the lesson has no row yet.
export function findLessonLogRowNumber(
  values: unknown[][],
  departmentId: string,
  date: string,
) {
  for (let index = 0; index < values.length; index += 1) {
    const entry = lessonLogRowToEntry(values[index]);
    if (entry && entry.departmentId === departmentId && entry.date === date) {
      return index + 1;
    }
  }
  return null;
}

export function lessonLogEntryToRow(entry: LessonLogEntry) {
  return [
    entry.departmentId,
    entry.date,
    entry.summary,
    entry.notes,
    entry.updatedAt,
    entry.updatedBy,
  ];
}

export function changedLessonLogFields(
  before: Pick<LessonLogEntry, "summary" | "notes"> | null,
  after: Pick<LessonLogEntry, "summary" | "notes">,
) {
  const fields: string[] = [];
  if ((before?.summary ?? "") !== after.summary) fields.push("summary");
  if ((before?.notes ?? "") !== after.notes) fields.push("notes");
  return fields;
}

// Members never receive notes or author details. Only lessons with a written
// summary are shown, newest first.
export function toPublicLessonLogEntries(
  entries: LessonLogEntry[],
  isKnownDepartment: (departmentId: string) => boolean,
): PublicLessonLogEntry[] {
  return entries
    .filter((entry) => entry.summary && isKnownDepartment(entry.departmentId))
    .map((entry) => ({
      departmentId: entry.departmentId,
      date: entry.date,
      summary: entry.summary,
    }))
    .sort((left, right) => right.date.localeCompare(left.date));
}
