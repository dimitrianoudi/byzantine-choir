"use client";

import { useMemo, useState } from "react";
import styles from "@/components/registry/registry.module.css";
import {
  dateTimeLabel,
  longDateLabel,
  monthLabel,
} from "@/lib/registry/format";
import type { LessonLogEntry, RegistryLesson } from "@/lib/registry/types";

type Notice = { kind: "success" | "error"; text: string } | null;
type Draft = { summary: string; notes: string };

export default function LessonLogPanel({
  departmentId,
  lessons,
  initialEntries,
}: {
  departmentId: string;
  lessons: RegistryLesson[];
  initialEntries: LessonLogEntry[];
}) {
  const [entries, setEntries] = useState<Record<string, LessonLogEntry>>(
    () => Object.fromEntries(initialEntries.map((entry) => [entry.date, entry])),
  );
  const today = new Date().toISOString().slice(0, 10);
  const monthKeys = useMemo(
    () => [...new Set(lessons.map((lesson) => lesson.monthKey))],
    [lessons],
  );
  const suggestedMonth =
    lessons.find((lesson) => lesson.date >= today && !lesson.isHoliday)
      ?.monthKey ||
    lessons.at(-1)?.monthKey ||
    monthKeys[0] ||
    "";
  const [selectedMonth, setSelectedMonth] = useState(suggestedMonth);
  const [openDate, setOpenDate] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>({ summary: "", notes: "" });
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  const monthLessons = lessons.filter(
    (lesson) => lesson.monthKey === selectedMonth,
  );
  const teachingLessons = lessons.filter((lesson) => !lesson.isHoliday);
  const documentedCount = teachingLessons.filter(
    (lesson) => entries[lesson.date]?.summary,
  ).length;

  function openLesson(lesson: RegistryLesson) {
    if (lesson.isHoliday) return;
    if (openDate === lesson.date) {
      setOpenDate(null);
      return;
    }
    const entry = entries[lesson.date];
    setDraft({ summary: entry?.summary ?? "", notes: entry?.notes ?? "" });
    setOpenDate(lesson.date);
    setNotice(null);
  }

  async function saveLesson(lesson: RegistryLesson) {
    const current = entries[lesson.date];
    setSaving(true);
    setNotice(null);
    try {
      const response = await fetch(
        `/api/registry/departments/${departmentId}/lessons`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            date: lesson.date,
            summary: draft.summary,
            notes: draft.notes,
            expectedUpdatedAt: current?.updatedAt || null,
          }),
        },
      );
      const data = (await response.json().catch(() => ({}))) as {
        entry?: LessonLogEntry;
        error?: string;
      };
      if (!response.ok || !data.entry) {
        throw new Error(data.error || "Η αποθήκευση δεν ολοκληρώθηκε.");
      }
      const saved = data.entry;
      setEntries((previous) => ({ ...previous, [lesson.date]: saved }));
      setOpenDate(null);
      setNotice({
        kind: "success",
        text: `Το μάθημα της ${longDateLabel(lesson.date)} αποθηκεύτηκε.`,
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

  const noticeNode = notice ? (
    <p
      className={`text-sm ${notice.kind === "error" ? "text-red" : "text-blue"}`}
      role={notice.kind === "error" ? "alert" : "status"}
    >
      {notice.text}
    </p>
  ) : null;

  return (
    <section className={styles.attendance}>
      <div className={styles.monthBar} aria-label="Επιλογή μήνα">
        {monthKeys.map((monthKey) => (
          <button
            key={monthKey}
            type="button"
            className={`${styles.monthButton} ${
              selectedMonth === monthKey ? styles.monthActive : ""
            }`}
            onClick={() => {
              setSelectedMonth(monthKey);
              setOpenDate(null);
            }}
          >
            {monthLabel(monthKey)}
          </button>
        ))}
      </div>

      <p className={styles.saveStatus}>
        {documentedCount} από {teachingLessons.length} μαθήματα έχουν
        καταγραφή
      </p>
      {!openDate && noticeNode && <div className="mb-2">{noticeNode}</div>}

      <div className={styles.logList}>
        {monthLessons.map((lesson) => {
          const entry = entries[lesson.date];
          const isOpen = openDate === lesson.date;
          return (
            <article key={lesson.id} className={styles.logItem}>
              <button
                type="button"
                className={`${styles.logRow} ${
                  isOpen ? styles.logRowOpen : ""
                } ${lesson.isHoliday ? styles.logRowHoliday : ""}`}
                disabled={lesson.isHoliday}
                aria-expanded={isOpen}
                onClick={() => openLesson(lesson)}
              >
                <span className={styles.logDate}>
                  {longDateLabel(lesson.date)}
                </span>
                {lesson.isHoliday ? (
                  <span className={styles.logPreview}>Αργία ★</span>
                ) : entry?.summary ? (
                  <span className={styles.logPreview}>{entry.summary}</span>
                ) : (
                  <span
                    className={`${styles.logPreview} ${styles.logPreviewEmpty}`}
                  >
                    Δεν έχει καταγραφεί ακόμη
                  </span>
                )}
                {!lesson.isHoliday && entry?.notes && (
                  <span className={styles.logBadge}>Σημειώσεις</span>
                )}
              </button>

              {isOpen && (
                <div className={styles.logEditor}>
                  <label className={styles.logField}>
                    <span>Τι κάναμε</span>
                    <textarea
                      rows={4}
                      maxLength={2000}
                      value={draft.summary}
                      placeholder="Π.χ. Εισαγωγή στον 2ο ήχο, ψαλμοί 1–3"
                      onChange={(event) =>
                        setDraft((current) => ({
                          ...current,
                          summary: event.target.value,
                        }))
                      }
                    />
                  </label>
                  <label className={styles.logField}>
                    <span>Ιδιωτικές σημειώσεις</span>
                    <textarea
                      rows={3}
                      maxLength={5000}
                      value={draft.notes}
                      onChange={(event) =>
                        setDraft((current) => ({
                          ...current,
                          notes: event.target.value,
                        }))
                      }
                    />
                    <small>
                      Ορατές μόνο σε διαχειριστές και στον υπεύθυνο του
                      τμήματος.
                    </small>
                  </label>
                  {noticeNode}
                  <div className={styles.logActions}>
                    {entry?.updatedAt && (
                      <span className={styles.logMeta}>
                        Τελευταία ενημέρωση: {entry.updatedBy},{" "}
                        {dateTimeLabel(entry.updatedAt)}
                      </span>
                    )}
                    <button
                      className="btn btn-outline btn-sm"
                      type="button"
                      onClick={() => setOpenDate(null)}
                      disabled={saving}
                    >
                      Ακύρωση
                    </button>
                    <button
                      className="btn btn-gold btn-sm"
                      type="button"
                      onClick={() => saveLesson(lesson)}
                      disabled={saving}
                    >
                      {saving ? "Αποθήκευση…" : "Αποθήκευση"}
                    </button>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
