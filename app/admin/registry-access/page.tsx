import type { Metadata } from "next";
import { redirect } from "next/navigation";
import RegistryAccessManager from "@/components/admin/RegistryAccessManager";
import { splitEmailList } from "@/lib/members/access";
import { readManagedMemberManifestFresh } from "@/lib/members/repository";
import { readRegistryAccessManifestFresh } from "@/lib/registry/accessRepository";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Πρόσβαση Μητρώου",
  robots: { index: false, follow: false },
};

export default async function RegistryAccessAdminPage() {
  const session = await getSession();
  if (!session.isLoggedIn) redirect("/login");
  if (session.user?.role !== "admin") redirect("/");

  const [members, registryAccess] = await Promise.all([
    readManagedMemberManifestFresh(),
    readRegistryAccessManifestFresh(),
  ]);
  const adminEmails = new Set(
    splitEmailList(process.env.ADMIN_GOOGLE_EMAILS),
  );
  const memberEmails = [
    ...members.manifest.members.map((member) => member.email),
    ...splitEmailList(process.env.ALLOWED_GOOGLE_EMAILS),
    ...registryAccess.manifest.grants.map((grant) => grant.email),
  ]
    .filter((email) => !adminEmails.has(email))
    .filter((email, index, all) => all.indexOf(email) === index)
    .sort((left, right) => left.localeCompare(right));

  return (
    <RegistryAccessManager
      initialManifest={registryAccess.manifest}
      memberEmails={memberEmails}
    />
  );
}
