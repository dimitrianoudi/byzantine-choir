import type { CSSProperties } from "react";
import Link from "next/link";
import DepartmentEmblem from "@/components/registry/DepartmentEmblem";
import styles from "@/components/registry/registry.module.css";
import { GROUP_COLORS } from "@/lib/registry/config";
import type { RegistryDepartmentSummary } from "@/lib/registry/types";

function formatShortDate(date: string | null) {
  if (!date) return "—";
  return new Intl.DateTimeFormat("el-GR", {
    day: "2-digit",
    month: "2-digit",
  }).format(new Date(`${date}T12:00:00`));
}

export default function DepartmentCards({
  departments,
  mode,
}: {
  departments: RegistryDepartmentSummary[];
  mode: "departments" | "attendance";
}) {
  return (
    <div className={styles.departmentGrid}>
      {departments.map((department) => {
        const colors = GROUP_COLORS[department.group];
        return (
          <Link
            key={department.id}
            href={`/departments/${department.id}${
              mode === "attendance" ? "?tab=attendance" : ""
            }`}
            className={styles.departmentCard}
            style={{ "--accent": colors.accent } as CSSProperties}
          >
            <DepartmentEmblem
              shortName={department.shortName}
              group={department.group}
              image={department.image}
            />
            <h2 className={styles.departmentName}>{department.name}</h2>
            {mode === "departments" ? (
              <>
                <p className={styles.departmentPatron}>{department.patron}</p>
                <p className={styles.departmentMeta}>
                  <strong>{department.studentCount}</strong> μαθητές ·{" "}
                  {department.weekdayLabel} {department.time.split("–")[0]}
                </p>
              </>
            ) : (
              <>
                <p className={styles.departmentPatron}>{department.patron}</p>
                <p className={styles.departmentMeta}>
                  Επόμενο:{" "}
                  <strong>{formatShortDate(department.nextLessonDate)}</strong>
                </p>
              </>
            )}
          </Link>
        );
      })}
    </div>
  );
}
