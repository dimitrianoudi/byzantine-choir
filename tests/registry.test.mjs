import assert from "node:assert/strict";
import test from "node:test";
import {
  attendanceStatusToSheetValue,
  columnIndexToLetter,
  parseDepartmentSheet,
  RegistrySheetFormatError,
} from "../lib/registry/parser.ts";
import {
  canEditAttendance,
  canViewDepartment,
} from "../lib/registry/policy.ts";

const departmentDefinition = {
  id: "b2-andron",
  name: "Β2 Ανδρών",
  shortName: "Β2",
  group: "men",
  weekday: 3,
  weekdayLabel: "Τετάρτη",
  time: "19:30–20:20",
  patron: "Άγιοι Πέντε Μάρτυρες",
  image: "/registry/saints/agioi-pente-martyres.jpg",
  order: 4,
  sheetAliases: ["Β2 Ανδρών"],
};

function sheetFixture() {
  return [
    ["Β2 Ανδρών"],
    ["Οδηγίες"],
    [],
    ["", "", "", "", "", "", "", "", "Νοέμβριος 2026"],
    [
      "Α/Α",
      "Ονοματεπώνυμο",
      "Ιδιότητα",
      "Τηλέφωνο",
      "Email",
      "Ηλικία/Τάξη",
      "Πέρυσι",
      "Παρατηρήσεις",
      "04/11",
      "11/11",
      "18/11 ★",
      "Π",
      "Α",
      "Δ",
      "%",
    ],
    [
      "1",
      "Δοκιμαστικός Μαθητής",
      "Μαθητής",
      "6900000000",
      "student@example.invalid",
      "20",
      "Αρχάριος",
      "",
      "Π",
      "Α",
      "",
      "1",
      "1",
      "0",
      "50%",
    ],
    [
      "2",
      "Δεύτερος Μαθητής",
      "Μαθητής",
      "",
      "",
      "",
      "",
      "",
      "Δ",
      "Π",
      "",
    ],
    ["", "ΣΥΝΟΛΑ ΜΑΘΗΜΑΤΩΝ", "", "", "", "", "", "", "1", "1"],
  ];
}

test("registry sheet parser maps lessons, students and attendance", () => {
  const department = parseDepartmentSheet(
    departmentDefinition,
    "Β2 Ανδρών",
    sheetFixture(),
    "2026-11-01",
  );

  assert.equal(department.students.length, 2);
  assert.equal(department.lessons.length, 3);
  assert.equal(department.lessons[0].date, "2026-11-04");
  assert.equal(department.lessons[2].isHoliday, true);
  assert.equal(department.nextLessonDate, "2026-11-04");
  assert.equal(
    department.students[0].attendance[department.lessons[0].id],
    "present",
  );
  assert.equal(
    department.students[0].attendance[department.lessons[1].id],
    "absent",
  );
  assert.equal(
    department.students[1].attendance[department.lessons[0].id],
    "excused",
  );
  assert.match(department.revision, /^[a-f0-9]{24}$/);
});

test("registry parser supports Sheets serial dates and Greek holiday labels", () => {
  const values = sheetFixture();
  values[4][8] = "46300";
  values[4][9] = "26 Οκτ ★";
  values[4][10] = "46033";

  const department = parseDepartmentSheet(
    departmentDefinition,
    "Β2 Ανδρών",
    values,
    "2026-10-01",
  );

  assert.deepEqual(
    department.lessons.map((lesson) => lesson.date),
    ["2026-10-05", "2026-10-26", "2027-01-11"],
  );
  assert.equal(department.lessons[1].isHoliday, true);
});

test("registry parser rejects sheets without lesson columns", () => {
  const values = sheetFixture();
  values[4] = values[4].slice(0, 8);
  assert.throws(
    () =>
      parseDepartmentSheet(
        departmentDefinition,
        "Β2 Ανδρών",
        values,
      ),
    RegistrySheetFormatError,
  );
});

test("attendance helpers preserve Google Sheet notation", () => {
  assert.equal(attendanceStatusToSheetValue("present"), "Π");
  assert.equal(attendanceStatusToSheetValue("absent"), "Α");
  assert.equal(attendanceStatusToSheetValue("excused"), "Δ");
  assert.equal(attendanceStatusToSheetValue(null), "");
  assert.equal(columnIndexToLetter(0), "A");
  assert.equal(columnIndexToLetter(25), "Z");
  assert.equal(columnIndexToLetter(26), "AA");
});

test("registry access policy scopes department leaders", () => {
  const owner = {
    email: "owner@example.invalid",
    role: "owner",
    departmentIds: [],
  };
  const leader = {
    email: "leader@example.invalid",
    role: "department_leader",
    departmentIds: ["b2-andron"],
  };
  const treasurer = {
    email: "treasurer@example.invalid",
    role: "treasurer",
    departmentIds: [],
  };

  assert.equal(canViewDepartment(owner, "a-andron"), true);
  assert.equal(canEditAttendance(owner, "a-andron"), true);
  assert.equal(canViewDepartment(leader, "b2-andron"), true);
  assert.equal(canEditAttendance(leader, "a-andron"), false);
  assert.equal(canViewDepartment(treasurer, "b2-andron"), false);
});
