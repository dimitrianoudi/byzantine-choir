"use client";

import { FormEvent, useState } from "react";
import { KeyRound, Save, Trash2 } from "lucide-react";
import { REGISTRY_DEPARTMENTS } from "@/lib/registry/config";
import type {
  RegistryAccessManifest,
  RegistryAccessRole,
} from "@/lib/registry/types";

type Notice = { kind: "success" | "error"; text: string } | null;

export default function RegistryAccessManager({
  initialManifest,
  memberEmails,
}: {
  initialManifest: RegistryAccessManifest;
  memberEmails: string[];
}) {
  const [manifest, setManifest] = useState(initialManifest);
  const [email, setEmail] = useState(memberEmails[0] || "");
  const [role, setRole] =
    useState<RegistryAccessRole>("department_leader");
  const [departmentIds, setDepartmentIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  function loadGrant(selectedEmail: string) {
    setEmail(selectedEmail);
    const grant = manifest.grants.find(
      (item) => item.email === selectedEmail,
    );
    setRole(grant?.role || "department_leader");
    setDepartmentIds(grant?.departmentIds || []);
    setNotice(null);
  }

  function toggleDepartment(departmentId: string) {
    setDepartmentIds((current) =>
      current.includes(departmentId)
        ? current.filter((id) => id !== departmentId)
        : [...current, departmentId],
    );
  }

  async function updateGrant(
    grant:
      | {
          role: RegistryAccessRole;
          departmentIds: string[];
        }
      | null,
  ) {
    if (!email) return;
    setBusy(true);
    setNotice(null);
    try {
      const response = await fetch("/api/admin/registry-access", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expectedRevision: manifest.revision,
          email,
          grant,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        manifest?: RegistryAccessManifest;
        error?: string;
      };
      if (!response.ok || !data.manifest) {
        throw new Error(data.error || "Η αποθήκευση δεν ολοκληρώθηκε.");
      }
      setManifest(data.manifest);
      setNotice({
        kind: "success",
        text: grant
          ? "Τα δικαιώματα αποθηκεύτηκαν."
          : "Τα δικαιώματα αφαιρέθηκαν.",
      });
    } catch (error) {
      setNotice({
        kind: "error",
        text:
          error instanceof Error
            ? error.message
            : "Η αποθήκευση δεν ολοκληρώθηκε.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    await updateGrant({
      role,
      departmentIds: role === "department_leader" ? departmentIds : [],
    });
  }

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <div className="flex items-center gap-3">
          <KeyRound size={28} className="text-blue" aria-hidden="true" />
          <h1 className="font-heading text-2xl font-bold text-blue">
            Πρόσβαση Μητρώου
          </h1>
        </div>
        <p className="max-w-2xl text-sm text-muted">
          Οι διαχειριστές βλέπουν όλα τα τμήματα. Εδώ αναθέτετε συγκεκριμένα
          τμήματα στους υπευθύνους τους.
        </p>
      </header>

      <form onSubmit={submit} className="card space-y-5 p-4 sm:p-5">
        <label className="grid gap-1.5">
          <span className="text-sm font-medium text-black">Μέλος</span>
          <select
            className="input input--full"
            value={email}
            onChange={(event) => loadGrant(event.target.value)}
            required
          >
            {memberEmails.length === 0 && (
              <option value="">Δεν υπάρχουν διαθέσιμα μέλη</option>
            )}
            {memberEmails.map((memberEmail) => (
              <option key={memberEmail} value={memberEmail}>
                {memberEmail}
              </option>
            ))}
          </select>
        </label>

        <label className="grid gap-1.5">
          <span className="text-sm font-medium text-black">Ρόλος</span>
          <select
            className="input input--full"
            value={role}
            onChange={(event) =>
              setRole(event.target.value as RegistryAccessRole)
            }
          >
            <option value="department_leader">Υπεύθυνος τμήματος</option>
            <option value="treasurer">Ταμίας</option>
          </select>
        </label>

        {role === "department_leader" && (
          <fieldset className="rounded-xl border border-subtle p-4">
            <legend className="px-2 font-medium">Τμήματα</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {REGISTRY_DEPARTMENTS.map((department) => (
                <label
                  key={department.id}
                  className="flex items-center gap-2 rounded-lg border border-subtle bg-white p-3 text-sm text-black"
                >
                  <input
                    type="checkbox"
                    checked={departmentIds.includes(department.id)}
                    onChange={() => toggleDepartment(department.id)}
                  />
                  {department.name}
                </label>
              ))}
            </div>
          </fieldset>
        )}

        {notice && (
          <p
            className={`text-sm ${
              notice.kind === "error" ? "text-red" : "text-blue"
            }`}
            role={notice.kind === "error" ? "alert" : "status"}
          >
            {notice.text}
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            className="btn btn-gold"
            disabled={
              busy ||
              !email ||
              (role === "department_leader" &&
                departmentIds.length === 0)
            }
          >
            <Save size={17} aria-hidden="true" />
            {busy ? "Αποθήκευση…" : "Αποθήκευση"}
          </button>
          <button
            type="button"
            className="btn btn-outline"
            disabled={
              busy ||
              !manifest.grants.some((grant) => grant.email === email)
            }
            onClick={() => updateGrant(null)}
          >
            <Trash2 size={17} aria-hidden="true" />
            Αφαίρεση
          </button>
        </div>
      </form>

      <section className="card overflow-hidden">
        <div className="border-b border-subtle px-4 py-3 font-semibold sm:px-5">
          Ενεργές αναθέσεις
        </div>
        {manifest.grants.length === 0 ? (
          <p className="px-4 py-6 text-sm text-muted">
            Δεν υπάρχουν αναθέσεις ακόμη.
          </p>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {manifest.grants.map((grant) => (
              <button
                key={grant.email}
                type="button"
                className="grid w-full gap-1 bg-white px-4 py-3 text-left hover:bg-[var(--blue-200)] sm:grid-cols-[minmax(0,1fr)_2fr] sm:px-5"
                onClick={() => loadGrant(grant.email)}
              >
                <span className="break-all font-medium">{grant.email}</span>
                <span className="text-sm text-muted">
                  {grant.role === "treasurer"
                    ? "Ταμίας"
                    : grant.departmentIds
                        .map(
                          (id) =>
                            REGISTRY_DEPARTMENTS.find(
                              (department) => department.id === id,
                            )?.name || id,
                        )
                        .join(", ")}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
