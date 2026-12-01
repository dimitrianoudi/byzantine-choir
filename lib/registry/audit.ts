import { PutObjectCommand } from "@aws-sdk/client-s3";
import { BUCKET, s3 } from "@/lib/s3";
import type {
  AttendanceChange,
  RegistryActor,
} from "@/lib/registry/types";

export async function recordAttendanceAudit(input: {
  actor: RegistryActor;
  departmentId: string;
  changes: AttendanceChange[];
}) {
  if (!BUCKET || input.changes.length === 0) return;
  const at = new Date().toISOString();
  const month = at.slice(0, 7);
  const key = `_registry/audit/${month}/${at.replace(/[:.]/g, "-")}-${crypto.randomUUID()}.json`;
  await s3.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      ContentType: "application/json; charset=utf-8",
      Body: JSON.stringify({
        at,
        actor: input.actor.email,
        actorRole: input.actor.role,
        departmentId: input.departmentId,
        changes: input.changes,
      }),
    }),
  );
}
