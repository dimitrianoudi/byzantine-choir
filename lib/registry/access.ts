import type { SessionData } from "@/lib/session";
import { getRegistryAccessManifest } from "@/lib/registry/accessRepository";
import type { RegistryActor } from "@/lib/registry/types";
export {
  canEditAttendance,
  canEditLessonLog,
  canViewDepartment,
  canViewPrivateLessonNotes,
} from "@/lib/registry/policy";

export async function getRegistryActor(
  session: Pick<SessionData, "isLoggedIn" | "user">,
): Promise<RegistryActor | null> {
  if (!session.isLoggedIn || !session.user?.email) return null;

  const email = session.user.email.toLowerCase();
  if (session.user.role === "admin") {
    return {
      email,
      role: "owner",
      departmentIds: [],
    };
  }

  const stored = await getRegistryAccessManifest();
  const grant = stored.manifest.grants.find((item) => item.email === email);
  if (!grant) return null;
  return {
    email,
    role: grant.role,
    departmentIds: grant.departmentIds,
  };
}
