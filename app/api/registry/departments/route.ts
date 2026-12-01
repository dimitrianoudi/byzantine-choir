export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getRegistryDepartments } from "@/lib/registry/googleSheets";
import { registryApiError, requireRegistryActor } from "@/lib/registry/api";
import { canViewDepartment } from "@/lib/registry/access";

export async function GET() {
  const authorization = await requireRegistryActor();
  if (!authorization.actor) return authorization.response;

  try {
    const departments = await getRegistryDepartments();
    const summaries = departments
      .filter((department) =>
        canViewDepartment(authorization.actor!, department.id),
      )
      .map(
        ({
          students: _students,
          lessons: _lessons,
          revision: _revision,
          sheetTitle: _sheetTitle,
          ...summary
        }) => summary,
      );
    return NextResponse.json(
      { departments: summaries },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return registryApiError(error);
  }
}
