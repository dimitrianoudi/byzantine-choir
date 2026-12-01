import {
  GetObjectCommand,
  PutObjectCommand,
} from "@aws-sdk/client-s3";
import { revalidateTag, unstable_cache } from "next/cache";
import { BUCKET, s3 } from "@/lib/s3";
import { registryAccessManifestSchema } from "@/lib/registry/schema";
import type {
  RegistryAccessManifest,
  StoredRegistryAccessManifest,
} from "@/lib/registry/types";

export const REGISTRY_ACCESS_KEY = "_registry/access.json";
export const REGISTRY_ACCESS_CACHE_TAG = "registry-access";

export class RegistryAccessRevisionConflictError extends Error {
  constructor() {
    super(
      "Τα δικαιώματα άλλαξαν από άλλη συνεδρία. Ανανεώστε τη σελίδα και δοκιμάστε ξανά.",
    );
    this.name = "RegistryAccessRevisionConflictError";
  }
}

export class RegistryAccessStorageUnavailableError extends Error {
  constructor() {
    super("Δεν έχει ρυθμιστεί η αποθήκευση S3 για τα δικαιώματα μητρώου.");
    this.name = "RegistryAccessStorageUnavailableError";
  }
}

function emptyManifest(): RegistryAccessManifest {
  return {
    schemaVersion: 1,
    revision: 0,
    updatedAt: new Date(0).toISOString(),
    grants: [],
  };
}

function isMissingObject(error: unknown) {
  const candidate = error as {
    name?: string;
    Code?: string;
    code?: string;
    $metadata?: { httpStatusCode?: number };
  };
  return (
    candidate?.name === "NoSuchKey" ||
    candidate?.name === "NotFound" ||
    candidate?.Code === "NoSuchKey" ||
    candidate?.code === "NoSuchKey" ||
    candidate?.$metadata?.httpStatusCode === 404
  );
}

function isPreconditionFailure(error: unknown) {
  const candidate = error as {
    name?: string;
    Code?: string;
    code?: string;
    $metadata?: { httpStatusCode?: number };
  };
  return (
    candidate?.name === "PreconditionFailed" ||
    candidate?.Code === "PreconditionFailed" ||
    candidate?.code === "PreconditionFailed" ||
    candidate?.$metadata?.httpStatusCode === 412
  );
}

async function readRemoteManifest(): Promise<StoredRegistryAccessManifest | null> {
  if (!BUCKET) return null;
  try {
    const response = await s3.send(
      new GetObjectCommand({
        Bucket: BUCKET,
        Key: REGISTRY_ACCESS_KEY,
      }),
    );
    const body = await response.Body?.transformToString();
    if (!body) return null;
    return {
      manifest: registryAccessManifestSchema.parse(JSON.parse(body)),
      etag: response.ETag || null,
      source: "s3",
    };
  } catch (error) {
    if (isMissingObject(error)) return null;
    throw error;
  }
}

export async function readRegistryAccessManifestFresh(): Promise<StoredRegistryAccessManifest> {
  const remote = await readRemoteManifest();
  if (remote) return remote;
  return {
    manifest: emptyManifest(),
    etag: null,
    source: "empty",
  };
}

const readCachedManifest = unstable_cache(
  readRegistryAccessManifestFresh,
  ["registry-access-manifest-v1"],
  {
    revalidate: 300,
    tags: [REGISTRY_ACCESS_CACHE_TAG],
  },
);

export async function getRegistryAccessManifest() {
  return readCachedManifest();
}

export async function saveRegistryAccessManifest(
  requestedManifest: RegistryAccessManifest,
  expectedRevision: number,
) {
  if (!BUCKET) throw new RegistryAccessStorageUnavailableError();

  const remote = await readRemoteManifest();
  const current = remote?.manifest || emptyManifest();
  if (current.revision !== expectedRevision) {
    throw new RegistryAccessRevisionConflictError();
  }

  const next = registryAccessManifestSchema.parse({
    ...requestedManifest,
    schemaVersion: 1,
    revision: current.revision + 1,
    updatedAt: new Date().toISOString(),
    grants: requestedManifest.grants
      .slice()
      .sort((left, right) => left.email.localeCompare(right.email)),
  });

  try {
    await s3.send(
      new PutObjectCommand({
        Bucket: BUCKET,
        Key: REGISTRY_ACCESS_KEY,
        ContentType: "application/json; charset=utf-8",
        Body: JSON.stringify(next, null, 2),
        ...(remote?.etag
          ? { IfMatch: remote.etag }
          : { IfNoneMatch: "*" }),
      }),
    );
  } catch (error) {
    if (isPreconditionFailure(error)) {
      throw new RegistryAccessRevisionConflictError();
    }
    throw error;
  }

  revalidateTag(REGISTRY_ACCESS_CACHE_TAG);
  return next;
}
