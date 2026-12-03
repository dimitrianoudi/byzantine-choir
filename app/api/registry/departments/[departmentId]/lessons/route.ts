export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { canEditLessonLog } from "@/lib/registry/access";
import {
  registryApiError,
  rejectUnsafeRegistryOrigin,
  requireRegistryActor,
} from "@/lib/registry/api";
import { recordLessonLogAudit } from "@/lib/registry/audit";
import { getDepartmentDefinition } from "@/lib/registry/config";
import { saveLessonLogEntry } from "@/lib/registry/lessonLog";
import { lessonLogUpdateSchema } from "@/lib/registry/schema";

export async function PUT(
  request: Request,
  context: { params: Promise<{ departmentId: string }> },
) {
  const authorization = await requireRegistryActor();
  if (!authorization.actor) return authorization.response;
  const unsafeOrigin = rejectUnsafeRegistryOrigin(request);
  if (unsafeOrigin) return unsafeOrigin;

  const { departmentId } = await context.params;
  if (!canEditLessonLog(authorization.actor, departmentId)) {
    return NextResponse.json(
      { error: "Δεν μπορείτε να γράψετε στο ημερολόγιο αυτού του τμήματος." },
      { status: 403 },
    );
  }
  if (!getDepartmentDefinition(departmentId)) {
    return NextResponse.json(
      { error: "Άγνωστο τμήμα." },
      { status: 404 },
    );
  }

  try {
    const input = lessonLogUpdateSchema.parse(await request.json());
    const { entry, changedFields } = await saveLessonLogEntry({
      departmentId,
      date: input.date,
      summary: input.summary,
      notes: input.notes,
      expectedUpdatedAt: input.expectedUpdatedAt,
      actor: authorization.actor,
    });
    try {
      await recordLessonLogAudit({
        actor: authorization.actor,
        departmentId,
        lessonDate: entry.date,
        changedFields,
      });
    } catch (auditError) {
      console.error("REGISTRY_AUDIT_ERROR", auditError);
    }
    return NextResponse.json(
      { entry },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return registryApiError(error);
  }
}
