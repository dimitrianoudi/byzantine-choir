import {
  REGISTRY_DEPARTMENTS,
  SCHOOL_YEAR_END,
  SCHOOL_YEAR_START,
} from "@/lib/registry/config";
import { columnIndexToLetter } from "@/lib/registry/parser";
import type {
  AttendanceStatus,
  RegistryDepartment,
  RegistryDepartmentDefinition,
} from "@/lib/registry/types";

const demoCounts: Record<string, number> = {
  "a-andron": 11,
  "a-gynaikon": 8,
  "b1-andron": 10,
  "b2-andron": 11,
  "b-gynaikon": 9,
  "p1-paidiko": 4,
  "p2-paidiko": 2,
};

const holidays = new Set([
  "2026-10-28",
  "2026-12-23",
  "2026-12-28",
  "2026-12-30",
  "2027-01-04",
  "2027-01-06",
  "2027-03-15",
]);

function lessonDates(definition: RegistryDepartmentDefinition) {
  const dates: string[] = [];
  const cursor = new Date(`${SCHOOL_YEAR_START}T12:00:00Z`);
  const end = new Date(`${SCHOOL_YEAR_END}T12:00:00Z`);
  while (cursor <= end) {
    if (cursor.getUTCDay() === definition.weekday) {
      dates.push(cursor.toISOString().slice(0, 10));
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

function demoStatus(
  studentIndex: number,
  lessonIndex: number,
  date: string,
  today: string,
): AttendanceStatus {
  if (date > today || holidays.has(date)) return null;
  if ((studentIndex + lessonIndex) % 11 === 0) return "excused";
  if ((studentIndex * 3 + lessonIndex) % 7 === 0) return "absent";
  return "present";
}

export function buildDemoDepartment(
  definition: RegistryDepartmentDefinition,
  today = new Date().toISOString().slice(0, 10),
): RegistryDepartment {
  const lessons = lessonDates(definition).map((date, index) => ({
    id: `col-${index + 8}-${date}`,
    columnIndex: index + 8,
    columnLetter: columnIndexToLetter(index + 8),
    date,
    label: `${date.slice(8, 10)}/${date.slice(5, 7)}`,
    monthKey: date.slice(0, 7),
    isHoliday: holidays.has(date),
  }));
  const count = demoCounts[definition.id] || 5;
  const students = Array.from({ length: count }, (_, index) => ({
    id: `row-${index + 6}`,
    sheetRow: index + 6,
    name: `Μαθητής ${index + 1}`,
    role: index === 0 ? "Υπεύθυνος τμήματος και μαθητής" : "Μαθητής",
    phone: `6900000${String(index + 1).padStart(3, "0")}`,
    email: `student${index + 1}@example.invalid`,
    age: definition.group === "kids" ? `${8 + index} ετών` : "",
    previousClass: "",
    notes: "",
    attendance: Object.fromEntries(
      lessons.map((lesson, lessonIndex) => [
        lesson.id,
        demoStatus(index, lessonIndex, lesson.date, today),
      ]),
    ),
  }));

  return {
    ...definition,
    sheetTitle: definition.name,
    studentCount: students.length,
    students,
    lessons,
    revision: `demo-${definition.id}`,
    nextLessonDate:
      lessons.find((lesson) => lesson.date >= today && !lesson.isHoliday)?.date ||
      null,
  };
}

export function buildDemoDepartments(today?: string) {
  return REGISTRY_DEPARTMENTS.map((definition) =>
    buildDemoDepartment(definition, today),
  );
}
