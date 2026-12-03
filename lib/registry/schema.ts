import { z } from "zod";
import { REGISTRY_DEPARTMENTS } from "@/lib/registry/config";

const departmentIds = new Set(
  REGISTRY_DEPARTMENTS.map((department) => department.id),
);

export const registryAccessGrantSchema = z
  .object({
    email: z.string().trim().email().transform((value) => value.toLowerCase()),
    role: z.enum(["department_leader", "treasurer"]),
    departmentIds: z.array(z.string()).max(REGISTRY_DEPARTMENTS.length),
    updatedAt: z.string().datetime(),
    updatedBy: z.string().trim().email().transform((value) => value.toLowerCase()),
  })
  .superRefine((grant, context) => {
    for (const departmentId of grant.departmentIds) {
      if (!departmentIds.has(departmentId)) {
        context.addIssue({
          code: "custom",
          message: `Unknown department: ${departmentId}`,
          path: ["departmentIds"],
        });
      }
    }
    if (
      grant.role === "department_leader" &&
      grant.departmentIds.length === 0
    ) {
      context.addIssue({
        code: "custom",
        message: "A department leader must have at least one department.",
        path: ["departmentIds"],
      });
    }
  });

export const registryAccessManifestSchema = z
  .object({
    schemaVersion: z.literal(1),
    revision: z.number().int().nonnegative(),
    updatedAt: z.string().datetime(),
    grants: z.array(registryAccessGrantSchema).max(500),
  })
  .superRefine((manifest, context) => {
    const emails = new Set<string>();
    for (const grant of manifest.grants) {
      if (emails.has(grant.email)) {
        context.addIssue({
          code: "custom",
          message: `Duplicate registry access email: ${grant.email}`,
          path: ["grants"],
        });
      }
      emails.add(grant.email);
    }
  });

export const attendanceStatusSchema = z.union([
  z.literal("present"),
  z.literal("absent"),
  z.literal("excused"),
  z.null(),
]);

export const attendanceChangeSchema = z.object({
  studentId: z.string().min(1).max(100),
  lessonId: z.string().min(1).max(100),
  status: attendanceStatusSchema,
});

export const lessonLogUpdateSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  summary: z.string().max(2_000),
  notes: z.string().max(5_000),
  expectedUpdatedAt: z.string().datetime().nullable(),
});
