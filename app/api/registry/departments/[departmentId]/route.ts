export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { canViewDepartment } from "@/lib/registry/access";
import { registryApiError, requireRegistryActor } from "@/lib/registry/api";
import { getRegistryDepartment } from "@/lib/registry/googleSheets";

export async function GET(
  _request: Request,
  context: { params: Promise<{ departmentId: string }> },
) {
  const authorization = await requireRegistryActor();
  if (!authorization.actor) return authorization.response;

  const { departmentId } = await context.params;
  if (!canViewDepartment(authorization.actor, departmentId)) {
    return NextResponse.json(
      { error: "Δεν έχετε πρόσβαση σε αυτό το τμήμα." },
      { status: 403 },
    );
  }

  try {
    const department = await getRegistryDepartment(departmentId);
    return NextResponse.json(
      { department },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return registryApiError(error);
  }
}
