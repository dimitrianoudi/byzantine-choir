"use client";

import type { CSSProperties } from "react";
import { useMemo, useState } from "react";
import Link from "next/link";
import { Mail, MessageSquare, Phone } from "lucide-react";
import DepartmentEmblem from "@/components/registry/DepartmentEmblem";
import LessonLogPanel from "@/components/registry/LessonLogPanel";
import styles from "@/components/registry/registry.module.css";
import { GROUP_COLORS } from "@/lib/registry/config";
import { dateLabel, monthLabel } from "@/lib/registry/format";
import type {
  AttendanceStatus,
  LessonLogEntry,
  RegistryDepartment,
  RegistryLesson,
  RegistryStudent,
} from "@/lib/registry/types";

type Tab = "students" | "attendance" | "lessons";
type Notice = { kind: "success" | "error"; text: string } | null;

const statusOrder: AttendanceStatus[] = [
  null,
  "present",
  "absent",
  "excused",
];

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join("")
    .toUpperCase();
}

function statusLabel(status: AttendanceStatus) {
  if (status === "present") return "Π";
  if (status === "absent") return "Α";
  if (status === "excused") return "Δ";
  return "—";
}

function statusClass(status: AttendanceStatus) {
  if (status === "present") return styles.present;
  if (status === "absent") return styles.absent;
  if (status === "excused") return styles.excused;
  return "";
}

function contactHref(kind: "phone" | "sms" | "email", value: string) {
  if (!value) return "#";
  if (kind === "email") return `mailto:${value}`;
  const phone = value.replace(/[^\d+]/g, "");
  return `${kind === "phone" ? "tel" : "sms"}:${phone}`;
}

export default function DepartmentDetail({
  initialDepartment,
  initialTab,
  initialLessonLog,
}: {
  initialDepartment: RegistryDepartment;
  initialTab: Tab;
  initialLessonLog: LessonLogEntry[];
}) {
  const [department, setDepartment] = useState(initialDepartment);
  const [tab, setTab] = useState<Tab>(initialTab);
  const [changes, setChanges] = useState<
    Record<string, AttendanceStatus>
  >({});
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const monthKeys = useMemo(
    () => [...new Set(department.lessons.map((lesson) => lesson.monthKey))],
    [department.lessons],
  );
  const today = new Date().toISOString().slice(0, 10);
  const suggestedMonth =
    department.lessons.find(
      (lesson) => lesson.date >= today && !lesson.isHoliday,
    )?.monthKey ||
    department.lessons.at(-1)?.monthKey ||
    monthKeys[0];
  const [selectedMonth, setSelectedMonth] = useState(
    suggestedMonth || "",
  );
  const lessons = department.lessons.filter(
    (lesson) => lesson.monthKey === selectedMonth,
  );
  const suggestedLesson =
    lessons.find((lesson) => lesson.date >= today && !lesson.isHoliday) ||
    lessons.filter((lesson) => !lesson.isHoliday).at(-1) ||
    lessons[0];
  const [selectedLessonId, setSelectedLessonId] = useState(
    suggestedLesson?.id || "",
  );
  const selectedLesson =
    lessons.find((lesson) => lesson.id === selectedLessonId) ||
    suggestedLesson;
  const colors = GROUP_COLORS[department.group];

  function changeKey(studentId: string, lessonId: string) {
    return `${studentId}:${lessonId}`;
  }

  function effectiveStatus(
    student: RegistryStudent,
    lesson: RegistryLesson,
  ) {
    const key = changeKey(student.id, lesson.id);
    return Object.prototype.hasOwnProperty.call(changes, key)
      ? changes[key]
      : student.attendance[lesson.id] ?? null;
  }

  function setAttendance(
    student: RegistryStudent,
    lesson: RegistryLesson,
    status: AttendanceStatus,
  ) {
    if (lesson.isHoliday) return;
    const key = changeKey(student.id, lesson.id);
    const original = student.attendance[lesson.id] ?? null;
    setChanges((current) => {
      const next = { ...current };
      if (status === original) delete next[key];
      else next[key] = status;
      return next;
    });
    setNotice(null);
  }

  function cycleAttendance(
    student: RegistryStudent,
    lesson: RegistryLesson,
  ) {
    const current = effectiveStatus(student, lesson);
    const index = statusOrder.indexOf(current);
    setAttendance(
      student,
      lesson,
      statusOrder[(index + 1) % statusOrder.length],
    );
  }

  function selectMonth(monthKey: string) {
    setSelectedMonth(monthKey);
    const monthLessons = department.lessons.filter(
      (lesson) => lesson.monthKey === monthKey && !lesson.isHoliday,
    );
    const next =
      monthLessons.find((lesson) => lesson.date >= today) ||
      monthLessons.at(-1);
    setSelectedLessonId(next?.id || "");
  }

  function markAllPresent() {
    if (!selectedLesson || selectedLesson.isHoliday) return;
    const next = { ...changes };
    for (const student of department.students) {
      const key = changeKey(student.id, selectedLesson.id);
      const original = student.attendance[selectedLesson.id] ?? null;
      if (original === "present") delete next[key];
      else next[key] = "present";
    }
    setChanges(next);
    setNotice(null);
  }

  async function saveChanges() {
    const payload = Object.entries(changes).map(([key, status]) => {
      const separator = key.indexOf(":");
      return {
        studentId: key.slice(0, separator),
        lessonId: key.slice(separator + 1),
        status,
      };
    });
    if (payload.length === 0) return;

    setSaving(true);
    setNotice(null);
    try {
      const response = await fetch(
        `/api/registry/departments/${department.id}/attendance`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            expectedRevision: department.revision,
            changes: payload,
          }),
        },
      );
      const data = (await response.json().catch(() => ({}))) as {
        department?: RegistryDepartment;
        error?: string;
      };
      if (!response.ok || !data.department) {
        throw new Error(data.error || "Η αποθήκευση δεν ολοκληρώθηκε.");
      }
      setDepartment(data.department);
      setChanges({});
      setNotice({
        kind: "success",
        text: "Οι παρουσίες αποθηκεύτηκαν στο Google Sheet.",
      });
    } catch (error) {
      setNotice({
        kind: "error",
        text:
          error instanceof Error
            ? error.message
            : "Η αποθήκευση δεν ολοκληρώθηκε.",
      });
    } finally {
      setSaving(false);
    }
  }

  function studentTotal(student: RegistryStudent) {
    const statuses = lessons
      .filter((lesson) => !lesson.isHoliday)
      .map((lesson) => effectiveStatus(student, lesson))
      .filter((status) => status !== null);
    return {
      present: statuses.filter((status) => status === "present").length,
      marked: statuses.length,
    };
  }

  return (
    <div className={styles.shell}>
      <Link href="/departments" className={styles.backLink}>
        ← Όλα τα τμήματα
      </Link>

      <section
        className={styles.hero}
        style={
          {
            "--accent": colors.accent,
            "--soft": colors.soft,
          } as CSSProperties
        }
      >
        <DepartmentEmblem
          shortName={department.shortName}
          group={department.group}
          image={department.image}
        />
        <div>
          <h1>{department.name}</h1>
          <p className={styles.heroPatron}>{department.patron}</p>
          <div className={styles.pills}>
            {department.feast && (
              <span className={styles.pill}>Εορτή: {department.feast}</span>
            )}
            <span className={styles.pill}>
              {department.weekdayLabel} {department.time}
            </span>
            <span className={styles.pill}>
              {department.studentCount} μαθητές
            </span>
          </div>
        </div>
      </section>

      <div className={styles.tabs} role="tablist">
        <button
          className={`${styles.tab} ${
            tab === "students" ? styles.tabActive : ""
          }`}
          type="button"
          role="tab"
          aria-selected={tab === "students"}
          onClick={() => setTab("students")}
        >
          Μαθητές
        </button>
        <button
          className={`${styles.tab} ${
            tab === "attendance" ? styles.tabActive : ""
          }`}
          type="button"
          role="tab"
          aria-selected={tab === "attendance"}
          onClick={() => setTab("attendance")}
        >
          Παρουσίες
        </button>
        <button
          className={`${styles.tab} ${
            tab === "lessons" ? styles.tabActive : ""
          }`}
          type="button"
          role="tab"
          aria-selected={tab === "lessons"}
          onClick={() => setTab("lessons")}
        >
          Ημερολόγιο
        </button>
      </div>

      {tab === "students" ? (
        <section className={styles.studentList}>
          {department.students.map((student) => (
            <article key={student.id} className={styles.studentRow}>
              <span className={styles.initials}>{initials(student.name)}</span>
              <div className="min-w-0">
                <div className={styles.studentName}>{student.name}</div>
                <div className={styles.studentSubline}>
                  {[student.role, student.age].filter(Boolean).join(" · ") ||
                    "Μαθητής"}
                </div>
              </div>
              <div className={styles.contactActions}>
                <a
                  className={styles.contactButton}
                  href={contactHref("phone", student.phone)}
                  aria-label={`Κλήση προς ${student.name}`}
                  aria-disabled={!student.phone}
                >
                  <Phone size={18} aria-hidden="true" />
                </a>
                <a
                  className={styles.contactButton}
                  href={contactHref("sms", student.phone)}
                  aria-label={`Μήνυμα προς ${student.name}`}
                  aria-disabled={!student.phone}
                >
                  <MessageSquare size={18} aria-hidden="true" />
                </a>
                <a
                  className={styles.contactButton}
                  href={contactHref("email", student.email)}
                  aria-label={`Email προς ${student.name}`}
                  aria-disabled={!student.email}
                >
                  <Mail size={18} aria-hidden="true" />
                </a>
              </div>
            </article>
          ))}
        </section>
      ) : tab === "attendance" ? (
        <section className={styles.attendance}>
          <div className={styles.monthBar} aria-label="Επιλογή μήνα">
            {monthKeys.map((monthKey) => (
              <button
                key={monthKey}
                type="button"
                className={`${styles.monthButton} ${
                  selectedMonth === monthKey ? styles.monthActive : ""
                }`}
                onClick={() => selectMonth(monthKey)}
              >
                {monthLabel(monthKey)}
              </button>
            ))}
          </div>

          <div className={styles.attendanceToolbar}>
            <p className={styles.saveStatus}>
              {Object.keys(changes).length > 0
                ? `${Object.keys(changes).length} αλλαγές δεν έχουν αποθηκευτεί`
                : "Όλες οι αλλαγές έχουν αποθηκευτεί"}
            </p>
            <div className={styles.attendanceActions}>
              <button
                className="btn btn-outline btn-sm"
                type="button"
                onClick={markAllPresent}
                disabled={!selectedLesson || selectedLesson.isHoliday || saving}
              >
                Όλοι παρόντες
              </button>
              <button
                className="btn btn-gold btn-sm"
                type="button"
                onClick={saveChanges}
                disabled={Object.keys(changes).length === 0 || saving}
              >
                {saving ? "Αποθήκευση…" : "Αποθήκευση"}
              </button>
            </div>
          </div>

          {notice && (
            <p
              className={`mb-2 text-sm ${
                notice.kind === "error" ? "text-red" : "text-blue"
              }`}
              role={notice.kind === "error" ? "alert" : "status"}
            >
              {notice.text}
            </p>
          )}

          <div className={styles.attendanceTableWrap}>
            <table className={styles.attendanceTable}>
              <thead>
                <tr>
                  <th>Ονοματεπώνυμο</th>
                  {lessons.map((lesson) => (
                    <th
                      key={lesson.id}
                      className={lesson.isHoliday ? styles.holiday : ""}
                      title={lesson.isHoliday ? "Αργία" : undefined}
                    >
                      {dateLabel(lesson.date)}
                      {lesson.isHoliday ? " ★" : ""}
                    </th>
                  ))}
                  <th>Π</th>
                </tr>
              </thead>
              <tbody>
                {department.students.map((student) => {
                  const total = studentTotal(student);
                  return (
                    <tr key={student.id}>
                      <td>{student.name}</td>
                      {lessons.map((lesson) => {
                        const status = effectiveStatus(student, lesson);
                        const key = changeKey(student.id, lesson.id);
                        return (
                          <td
                            key={lesson.id}
                            className={
                              lesson.isHoliday ? styles.holiday : ""
                            }
                          >
                            {lesson.isHoliday ? (
                              <span aria-label="Αργία">★</span>
                            ) : (
                              <button
                                type="button"
                                className={`${styles.statusButton} ${statusClass(
                                  status,
                                )} ${
                                  Object.prototype.hasOwnProperty.call(
                                    changes,
                                    key,
                                  )
                                    ? styles.changed
                                    : ""
                                }`}
                                onClick={() =>
                                  cycleAttendance(student, lesson)
                                }
                                aria-label={`${student.name}, ${dateLabel(
                                  lesson.date,
                                )}: ${statusLabel(status)}`}
                              >
                                {statusLabel(status)}
                              </button>
                            )}
                          </td>
                        );
                      })}
                      <td>
                        <strong>
                          {total.present}/{total.marked}
                        </strong>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className={styles.mobileAttendance}>
            <div className={styles.lessonBar} aria-label="Επιλογή μαθήματος">
              {lessons.map((lesson) => (
                <button
                  key={lesson.id}
                  type="button"
                  disabled={lesson.isHoliday}
                  className={`${styles.lessonButton} ${
                    selectedLesson?.id === lesson.id
                      ? styles.lessonActive
                      : ""
                  }`}
                  onClick={() => setSelectedLessonId(lesson.id)}
                >
                  {dateLabel(lesson.date)}
                  {lesson.isHoliday ? " ★" : ""}
                </button>
              ))}
            </div>
            {selectedLesson &&
              department.students.map((student) => {
                const current = effectiveStatus(student, selectedLesson);
                return (
                  <div
                    key={student.id}
                    className={styles.mobileAttendanceRow}
                  >
                    <span className={styles.studentName}>{student.name}</span>
                    <div className={styles.statusChoices}>
                      {(
                        [
                          ["present", "Π"],
                          ["absent", "Α"],
                          ["excused", "Δ"],
                        ] as const
                      ).map(([status, label]) => (
                        <button
                          key={status}
                          type="button"
                          className={`${styles.statusButton} ${
                            current === status ? statusClass(status) : ""
                          }`}
                          onClick={() =>
                            setAttendance(
                              student,
                              selectedLesson,
                              current === status ? null : status,
                            )
                          }
                          aria-pressed={current === status}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
          </div>
        </section>
      ) : null}
      {tab === "lessons" && (
        <LessonLogPanel
          departmentId={department.id}
          lessons={department.lessons}
          initialEntries={initialLessonLog}
        />
      )}
    </div>
  );
}
