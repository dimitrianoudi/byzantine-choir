import type { Metadata } from "next";
import { redirect } from "next/navigation";
import DepartmentDetail from "@/components/registry/DepartmentDetail";
import RegistryError from "@/components/registry/RegistryError";
import { canViewDepartment, getRegistryActor } from "@/lib/registry/access";
import { getRegistryDepartment } from "@/lib/registry/googleSheets";
import { getDepartmentLessonLog } from "@/lib/registry/lessonLog";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Τμήμα",
  robots: { index: false, follow: false },
};

export default async function DepartmentPage({
  params,
  searchParams,
}: {
  params: Promise<{ departmentId: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const session = await getSession();
  if (!session.isLoggedIn) redirect("/login");
  const actor = await getRegistryActor(session);
  if (!actor) redirect("/");

  const { departmentId } = await params;
  if (!canViewDepartment(actor, departmentId)) redirect("/departments");

  try {
    const [department, lessonLog, query] = await Promise.all([
      getRegistryDepartment(departmentId),
      getDepartmentLessonLog(departmentId),
      searchParams,
    ]);
    const initialTab =
      query.tab === "attendance" || query.tab === "lessons"
        ? query.tab
        : "students";
    return (
      <DepartmentDetail
        initialDepartment={department}
        initialTab={initialTab}
        initialLessonLog={lessonLog}
      />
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
