export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { z } from "zod";
import { canEditAttendance } from "@/lib/registry/access";
import {
  registryApiError,
  rejectUnsafeRegistryOrigin,
  requireRegistryActor,
} from "@/lib/registry/api";
import { recordAttendanceAudit } from "@/lib/registry/audit";
import { updateDepartmentAttendance } from "@/lib/registry/googleSheets";
import { attendanceChangeSchema } from "@/lib/registry/schema";

const updateSchema = z.object({
  expectedRevision: z.string().min(1).max(100),
  changes: z.array(attendanceChangeSchema).min(1).max(1_000),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ departmentId: string }> },
) {
  const authorization = await requireRegistryActor();
  if (!authorization.actor) return authorization.response;
  const unsafeOrigin = rejectUnsafeRegistryOrigin(request);
  if (unsafeOrigin) return unsafeOrigin;

  const { departmentId } = await context.params;
  if (!canEditAttendance(authorization.actor, departmentId)) {
    return NextResponse.json(
      { error: "Δεν μπορείτε να αλλάξετε παρουσίες σε αυτό το τμήμα." },
      { status: 403 },
    );
  }

  try {
    const input = updateSchema.parse(await request.json());
    const deduplicated = new Map(
      input.changes.map((change) => [
        `${change.studentId}:${change.lessonId}`,
        change,
      ]),
    );
    const changes = [...deduplicated.values()];
    const department = await updateDepartmentAttendance(
      departmentId,
      input.expectedRevision,
      changes,
    );
    try {
      await recordAttendanceAudit({
        actor: authorization.actor,
        departmentId,
        changes,
      });
    } catch (auditError) {
      console.error("REGISTRY_AUDIT_ERROR", auditError);
    }
    return NextResponse.json(
      { department },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return registryApiError(error);
  }
}
