import type { Metadata } from "next";
import { redirect } from "next/navigation";
import DepartmentCards from "@/components/registry/DepartmentCards";
import RegistryError from "@/components/registry/RegistryError";
import styles from "@/components/registry/registry.module.css";
import { getSession } from "@/lib/session";
import { canViewDepartment, getRegistryActor } from "@/lib/registry/access";
import { getRegistryDepartments } from "@/lib/registry/googleSheets";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Τμήματα",
  robots: { index: false, follow: false },
};

export default async function DepartmentsPage() {
  const session = await getSession();
  if (!session.isLoggedIn) redirect("/login");
  const actor = await getRegistryActor(session);
  if (!actor) redirect("/");

  try {
    const departments = (await getRegistryDepartments())
      .filter((department) => canViewDepartment(actor, department.id))
      .map(
        ({
          students: _students,
          lessons: _lessons,
          revision: _revision,
          sheetTitle: _sheetTitle,
          ...summary
        }) => summary,
      );

    return (
      <div className={styles.shell}>
        <header className={styles.pageHeading}>
          <h1>Τμήματα</h1>
          <span>05/10/2026 – 16/06/2027</span>
        </header>
        {departments.length > 0 ? (
          <DepartmentCards departments={departments} mode="departments" />
        ) : (
          <div className={styles.emptyState}>
            Δεν σας έχει ανατεθεί κάποιο τμήμα.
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
