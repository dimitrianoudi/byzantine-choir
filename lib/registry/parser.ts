import { createHash } from "node:crypto";
import type {
  AttendanceStatus,
  RegistryDepartment,
  RegistryDepartmentDefinition,
  RegistryLesson,
  RegistryStudent,
} from "@/lib/registry/types";

export class RegistrySheetFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RegistrySheetFormatError";
  }
}

function normalizeText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[΄’'`]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLocaleLowerCase("el-GR");
}

export function columnIndexToLetter(index: number) {
  let value = index + 1;
  let result = "";
  while (value > 0) {
    const remainder = (value - 1) % 26;
    result = String.fromCharCode(65 + remainder) + result;
    value = Math.floor((value - 1) / 26);
  }
  return result;
}

function schoolYearDate(
  day: number,
  month: number,
  explicitYear?: number,
) {
  let year = explicitYear ?? (month >= 9 ? 2026 : 2027);
  if (year < 100) year += 2000;
  if (
    day < 1 ||
    day > 31 ||
    month < 1 ||
    month > 12 ||
    year < 2020 ||
    year > 2100
  ) {
    return null;
  }

  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function parseLessonDate(value: string) {
  if (/^\d{4,5}(?:\.\d+)?$/.test(value)) {
    const serial = Number(value);
    const date = new Date(
      Date.UTC(1899, 11, 30) + Math.floor(serial) * 86_400_000,
    );
    return schoolYearDate(date.getUTCDate(), date.getUTCMonth() + 1);
  }

  const match = value.match(
    /(?:^|\D)(\d{1,2})[./-](\d{1,2})(?:[./-](\d{2,4}))?(?:\D|$)/,
  );
  if (match) {
    return schoolYearDate(
      Number(match[1]),
      Number(match[2]),
      match[3] ? Number(match[3]) : undefined,
    );
  }

  const namedMonthMatch = normalizeText(value).match(
    /(?:^|\D)(\d{1,2})\s*([α-ω]+)(?:\D|$)/u,
  );
  if (!namedMonthMatch) return null;
  const monthPrefixes = [
    "ιαν",
    "φεβ",
    "μαρ",
    "απρ",
    "μαι",
    "ιουν",
    "ιουλ",
    "αυγ",
    "σεπ",
    "οκτ",
    "νοε",
    "δεκ",
  ];
  const month =
    monthPrefixes.findIndex((prefix) =>
      namedMonthMatch[2].startsWith(prefix),
    ) + 1;
  return schoolYearDate(Number(namedMonthMatch[1]), month);
}

function parseAttendanceStatus(value: string): AttendanceStatus {
  const normalized = normalizeText(value).toUpperCase();
  if (normalized === "Π" || normalized === "P") return "present";
  if (normalized === "Α" || normalized === "A") return "absent";
  if (
    normalized === "Δ" ||
    normalized === "D" ||
    normalized === "E"
  ) {
    return "excused";
  }
  return null;
}

export function attendanceStatusToSheetValue(status: AttendanceStatus) {
  if (status === "present") return "Π";
  if (status === "absent") return "Α";
  if (status === "excused") return "Δ";
  return "";
}

function createRevision(values: string[][]) {
  return createHash("sha256")
    .update(JSON.stringify(values))
    .digest("hex")
    .slice(0, 24);
}

function valueAt(row: string[] | undefined, column: number) {
  return String(row?.[column] ?? "").trim();
}

function isSummaryRow(name: string) {
  const normalized = normalizeText(name);
  return (
    normalized.includes("συνολ") ||
    normalized.includes("μαθημα") ||
    normalized.includes("παρουσι")
  );
}

export function parseDepartmentSheet(
  definition: RegistryDepartmentDefinition,
  sheetTitle: string,
  rawValues: unknown[][],
  today = new Date().toISOString().slice(0, 10),
): RegistryDepartment {
  const values = rawValues.map((row) =>
    row.map((value) => String(value ?? "").trim()),
  );
  if (values.length < 5) {
    throw new RegistrySheetFormatError(
      `Η καρτέλα «${sheetTitle}» δεν έχει τις αναμενόμενες επικεφαλίδες.`,
    );
  }

  const header = values[4] || [];
  const lessons: RegistryLesson[] = [];
  for (let columnIndex = 8; columnIndex < header.length; columnIndex += 1) {
    const label = valueAt(header, columnIndex);
    const date = parseLessonDate(label);
    if (!date) continue;
    lessons.push({
      id: `col-${columnIndex}-${date}`,
      columnIndex,
      columnLetter: columnIndexToLetter(columnIndex),
      date,
      label: label.replace(/[★*]/g, "").trim(),
      monthKey: date.slice(0, 7),
      isHoliday: /[★*]/.test(label),
    });
  }

  if (lessons.length === 0) {
    throw new RegistrySheetFormatError(
      `Δεν βρέθηκαν ημερομηνίες μαθημάτων στην καρτέλα «${sheetTitle}».`,
    );
  }

  const students: RegistryStudent[] = [];
  for (let rowIndex = 5; rowIndex < values.length; rowIndex += 1) {
    const row = values[rowIndex] || [];
    const name = valueAt(row, 1);
    if (!name || isSummaryRow(name)) continue;

    const attendance: Record<string, AttendanceStatus> = {};
    for (const lesson of lessons) {
      attendance[lesson.id] = parseAttendanceStatus(
        valueAt(row, lesson.columnIndex),
      );
    }

    students.push({
      id: `row-${rowIndex + 1}`,
      sheetRow: rowIndex + 1,
      name,
      role: valueAt(row, 2),
      phone: valueAt(row, 3),
      email: valueAt(row, 4),
      age: valueAt(row, 5),
      previousClass: valueAt(row, 6),
      notes: valueAt(row, 7),
      attendance,
    });
  }

  return {
    ...definition,
    sheetTitle,
    studentCount: students.length,
    students,
    lessons,
    revision: createRevision(values),
    nextLessonDate:
      lessons.find((lesson) => lesson.date >= today && !lesson.isHoliday)?.date ||
      null,
  };
}
