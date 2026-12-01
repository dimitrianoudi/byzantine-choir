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
