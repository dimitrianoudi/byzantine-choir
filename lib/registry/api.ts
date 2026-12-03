import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { SITE_URL } from "@/lib/site";
import { getRegistryActor } from "@/lib/registry/access";

export async function requireRegistryActor() {
  const session = await getSession();
  const actor = await getRegistryActor(session);
  if (!actor) {
    return {
      actor: null,
      response: NextResponse.json(
        { error: "Δεν έχετε πρόσβαση στο μητρώο." },
        { status: 403 },
      ),
    };
  }
  return { actor, response: null };
}

export function rejectUnsafeRegistryOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin && process.env.NODE_ENV !== "production") return null;
  const allowed = new Set([new URL(request.url).origin, SITE_URL]);
  if (origin && allowed.has(origin)) return null;
  return NextResponse.json(
    { error: "Invalid request origin" },
    { status: 403 },
  );
}

export function registryApiError(error: unknown) {
  const message =
    error instanceof Error
      ? error.message
      : "Παρουσιάστηκε απρόβλεπτο σφάλμα.";
  const name = error instanceof Error ? error.name : "";

  if (name === "RegistryRevisionConflictError") {
    return NextResponse.json({ error: message }, { status: 409 });
  }
  if (name === "RegistryValidationError") {
    return NextResponse.json({ error: message }, { status: 400 });
  }
  if (
    name === "RegistryConfigurationError" ||
    name === "RegistrySheetFormatError"
  ) {
    return NextResponse.json({ error: message }, { status: 503 });
  }
  if (
    name === "RegistryAccessRevisionConflictError" ||
    name === "RegistryAccessStorageUnavailableError"
  ) {
    return NextResponse.json(
      { error: message },
      { status: name.includes("Conflict") ? 409 : 503 },
    );
  }
  if (name === "ZodError") {
    return NextResponse.json(
      { error: "Τα στοιχεία της αίτησης δεν είναι έγκυρα." },
      { status: 400 },
    );
  }

  console.error("REGISTRY_API_ERROR", error);
  return NextResponse.json({ error: message }, { status: 500 });
}
