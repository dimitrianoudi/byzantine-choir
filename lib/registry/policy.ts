import type { RegistryActor } from "@/lib/registry/types";

export function canViewDepartment(
  actor: RegistryActor,
  departmentId: string,
) {
  return (
    actor.role === "owner" ||
    (actor.role === "department_leader" &&
      actor.departmentIds.includes(departmentId))
  );
}

export function canEditAttendance(
  actor: RegistryActor,
  departmentId: string,
) {
  return canViewDepartment(actor, departmentId);
}

// Lesson notes are private to the admin and the leader of that department.
export function canEditLessonLog(
  actor: RegistryActor,
  departmentId: string,
) {
  return canViewDepartment(actor, departmentId);
}

export function canViewPrivateLessonNotes(
  actor: RegistryActor,
  departmentId: string,
) {
  return canViewDepartment(actor, departmentId);
}
