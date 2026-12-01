export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { splitEmailList } from "@/lib/members/access";
import {
  rejectUnsafeMemberMutationOrigin,
  requireMemberAdmin,
} from "@/lib/members/admin";
import { registryApiError } from "@/lib/registry/api";
import {
  readRegistryAccessManifestFresh,
  saveRegistryAccessManifest,
} from "@/lib/registry/accessRepository";
import { registryAccessGrantSchema } from "@/lib/registry/schema";

const updateSchema = z.object({
  expectedRevision: z.number().int().nonnegative(),
  email: z.string().trim().email().transform((value) => value.toLowerCase()),
  grant: registryAccessGrantSchema
    .pick({ role: true, departmentIds: true })
    .nullable(),
});

export async function GET() {
  const unauthorized = await requireMemberAdmin();
  if (unauthorized) return unauthorized;
  try {
    const stored = await readRegistryAccessManifestFresh();
    return NextResponse.json(
      { manifest: stored.manifest },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return registryApiError(error);
  }
}

export async function PUT(request: Request) {
  const unauthorized = await requireMemberAdmin();
  if (unauthorized) return unauthorized;
  const unsafeOrigin = rejectUnsafeMemberMutationOrigin(request);
  if (unsafeOrigin) return unsafeOrigin;

  try {
    const input = updateSchema.parse(await request.json());
    if (splitEmailList(process.env.ADMIN_GOOGLE_EMAILS).includes(input.email)) {
      return NextResponse.json(
        { error: "Οι διαχειριστές έχουν ήδη πλήρη πρόσβαση." },
        { status: 409 },
      );
    }

    const session = await getSession();
    if (!session.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const stored = await readRegistryAccessManifestFresh();
    const grants = stored.manifest.grants.filter(
      (grant) => grant.email !== input.email,
    );
    if (input.grant) {
      grants.push({
        email: input.email,
        role: input.grant.role,
        departmentIds: input.grant.departmentIds,
        updatedAt: new Date().toISOString(),
        updatedBy: session.user.email.toLowerCase(),
      });
    }

    const manifest = await saveRegistryAccessManifest(
      { ...stored.manifest, grants },
      input.expectedRevision,
    );
    return NextResponse.json(
      { manifest },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return registryApiError(error);
  }
}
