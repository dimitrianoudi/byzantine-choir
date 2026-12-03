import type { CSSProperties } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import RegistryError from "@/components/registry/RegistryError";
import styles from "@/components/registry/registry.module.css";
import { GROUP_COLORS, REGISTRY_DEPARTMENTS } from "@/lib/registry/config";
import { longDateLabel } from "@/lib/registry/format";
import { getPublicLessonLogEntries } from "@/lib/registry/lessonLog";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Ημερολόγιο Μαθημάτων",
  robots: { index: false, follow: false },
};

export default async function LessonsPage({
  searchParams,
}: {
  searchParams: Promise<{ dept?: string }>;
}) {
  const session = await getSession();
  if (!session.isLoggedIn) redirect("/login");

  const query = await searchParams;
  const selected = REGISTRY_DEPARTMENTS.find(
    (department) => department.id === query.dept,
  );

  try {
    const entries = await getPublicLessonLogEntries();
    const visible = selected
      ? entries.filter((entry) => entry.departmentId === selected.id)
      : entries;

    return (
      <div className={styles.shell}>
        <header className={styles.pageHeading}>
          <h1>Ημερολόγιο Μαθημάτων</h1>
          <span>Τι διδάχθηκε σε κάθε μάθημα</span>
        </header>

        <nav className={styles.monthBar} aria-label="Φίλτρο τμήματος">
          <Link
            href="/lessons"
            className={`${styles.monthButton} ${styles.filterLink} ${
              selected ? "" : styles.monthActive
            }`}
          >
            Όλα
          </Link>
          {REGISTRY_DEPARTMENTS.map((department) => (
            <Link
              key={department.id}
              href={`/lessons?dept=${department.id}`}
              className={`${styles.monthButton} ${styles.filterLink} ${
                selected?.id === department.id ? styles.monthActive : ""
              }`}
            >
              {department.shortName}
            </Link>
          ))}
        </nav>

        {visible.length === 0 ? (
          <div className={styles.emptyState}>
            Δεν έχει καταγραφεί ακόμη κάποιο μάθημα.
          </div>
        ) : (
          <div className={styles.logEntries}>
            {visible.map((entry) => {
              const department = REGISTRY_DEPARTMENTS.find(
                (item) => item.id === entry.departmentId,
              );
              if (!department) return null;
              const colors = GROUP_COLORS[department.group];
              return (
                <article
                  key={`${entry.departmentId}-${entry.date}`}
                  className={styles.logEntryCard}
                  style={{ "--accent": colors.accent } as CSSProperties}
                >
                  <header className={styles.logEntryHead}>
                    <strong className={styles.logEntryDept}>
                      {department.name}
                    </strong>
                    <time
                      className={styles.logEntryDate}
                      dateTime={entry.date}
                    >
                      {longDateLabel(entry.date)}
                    </time>
                  </header>
                  <p className={styles.logEntrySummary}>{entry.summary}</p>
                </article>
              );
            })}
          </div>
        )}
      </div>
    );
  } catch (error) {
    return (
      <RegistryError
        message={
          error instanceof Error
            ? error.message
            : "Δεν ήταν δυνατή η σύνδεση με το Google Sheet."
        }
      />
    );
  }
}
