"use client";

import { useCallback, useEffect, useState } from "react";
import { useT } from "@/lib/i18n/context";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LangToggle } from "@/components/LangToggle";

type Membership = {
  workspaceId: string;
  workspaceName: string;
  role: string;
};

type AdminUser = {
  id: string;
  name: string;
  email: string;
  systemRole: string;
  createdAt: string;
  memberships: Membership[];
};

type WorkspaceOption = { id: string; name: string };

export function UsersAdmin({ currentUserId }: { currentUserId: string }) {
  const t = useT();

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [workspaces, setWorkspaces] = useState<WorkspaceOption[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<AdminUser | null>(null);
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    try {
      const [uRes, wRes] = await Promise.all([
        fetch("/api/admin/users"),
        fetch("/api/admin/workspaces"),
      ]);
      if (!uRes.ok || !wRes.ok) throw new Error("failed");
      const uData = await uRes.json();
      const wData = await wRes.json();
      setUsers(uData.users);
      setWorkspaces(wData.workspaces);
      setError(null);
    } catch {
      setError(t("admin.loadFailed"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleDelete(user: AdminUser) {
    if (!window.confirm(t("admin.deleteConfirm", { name: user.name }))) return;
    const res = await fetch(`/api/admin/users/${user.id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? t("admin.loadFailed"));
      return;
    }
    setError(null);
    load();
  }

  return (
    <div className="flex min-h-screen flex-col" style={{ background: "var(--bg)" }}>
      <header
        className="flex items-center justify-between gap-4 border-b px-4 py-2.5"
        style={{ borderColor: "var(--border)", background: "var(--surface)" }}
      >
        <div className="flex items-center gap-3">
          <a
            href="/"
            className="text-[13px] font-medium hover:opacity-80"
            style={{ color: "var(--accent)" }}
          >
            {t("admin.backToBoard")}
          </a>
          <span className="font-semibold text-[15px] tracking-tight">
            {t("admin.title")}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <LangToggle />
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-[15px] font-semibold">{t("admin.title")}</h2>
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="rounded-md px-3 py-1.5 text-[13px] font-medium"
            style={{ background: "var(--accent)", color: "var(--accent-fg)" }}
          >
            {t("admin.newUser")}
          </button>
        </div>

        {error && (
          <div
            className="mb-4 rounded-md px-3 py-2 text-[13px]"
            style={{ background: "var(--danger-soft)", color: "var(--danger)" }}
            role="alert"
          >
            {error}
          </div>
        )}

        <div
          className="overflow-hidden rounded-lg border"
          style={{ borderColor: "var(--border)", background: "var(--surface)" }}
        >
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr style={{ color: "var(--muted)" }}>
                <th className="px-3 py-2 font-medium">{t("admin.name")}</th>
                <th className="px-3 py-2 font-medium">{t("admin.role")}</th>
                <th className="px-3 py-2 font-medium">{t("admin.memberships")}</th>
                <th className="px-3 py-2 text-right font-medium">
                  {t("admin.actions")}
                </th>
              </tr>
            </thead>
            <tbody>
              {!loading && users.length === 0 && (
                <tr>
                  <td
                    colSpan={4}
                    className="px-3 py-6 text-center"
                    style={{ color: "var(--muted)" }}
                  >
                    {t("admin.empty")}
                  </td>
                </tr>
              )}
              {users.map((u) => (
                <tr key={u.id} className="border-t" style={{ borderColor: "var(--border)" }}>
                  <td className="px-3 py-2.5 align-top">
                    <div className="font-medium">
                      {u.name}
                      {u.id === currentUserId && (
                        <span className="ml-1.5 text-[11px]" style={{ color: "var(--muted)" }}>
                          {t("admin.you")}
                        </span>
                      )}
                    </div>
                    <div className="text-[12px]" style={{ color: "var(--muted)" }}>
                      {u.email}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 align-top">
                    <RoleBadge role={u.systemRole} />
                  </td>
                  <td className="px-3 py-2.5 align-top">
                    {u.memberships.length === 0 ? (
                      <span style={{ color: "var(--muted)" }}>
                        {t("admin.noMemberships")}
                      </span>
                    ) : (
                      <div className="flex flex-col gap-0.5">
                        {u.memberships.map((m) => (
                          <span key={m.workspaceId}>
                            {m.workspaceName}
                            <span style={{ color: "var(--muted)" }}>
                              {" "}
                              · {m.role === "owner" ? t("admin.owner") : t("admin.member")}
                            </span>
                          </span>
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right align-top">
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditing(u)}
                        className="rounded-md border px-2 py-1 text-[12px] hover:opacity-80"
                        style={{ borderColor: "var(--border)" }}
                      >
                        {t("admin.edit")}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(u)}
                        disabled={u.id === currentUserId}
                        className="rounded-md border px-2 py-1 text-[12px] hover:opacity-80 disabled:opacity-40"
                        style={{ borderColor: "var(--border)", color: "var(--danger)" }}
                      >
                        {t("admin.delete")}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>

      {(creating || editing) && (
        <UserFormModal
          user={editing}
          workspaces={workspaces}
          onClose={() => {
            setCreating(false);
            setEditing(null);
          }}
          onSaved={() => {
            setCreating(false);
            setEditing(null);
            load();
          }}
        />
      )}
    </div>
  );
}

function RoleBadge({ role }: { role: string }) {
  const t = useT();
  const isAdmin = role === "ADMIN";
  return (
    <span
      className="rounded-full px-2 py-0.5 text-[11px] font-semibold"
      style={{
        background: isAdmin ? "var(--accent-soft)" : "var(--surface-2)",
        color: isAdmin ? "var(--accent)" : "var(--muted)",
      }}
    >
      {isAdmin ? t("admin.roleAdmin") : t("admin.roleMember")}
    </span>
  );
}

type DraftMembership = { workspaceId: string; role: string };

function UserFormModal({
  user,
  workspaces,
  onClose,
  onSaved,
}: {
  user: AdminUser | null;
  workspaces: WorkspaceOption[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useT();
  const isEdit = user !== null;

  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [password, setPassword] = useState("");
  const [systemRole, setSystemRole] = useState(user?.systemRole ?? "MEMBER");
  const [memberships, setMemberships] = useState<DraftMembership[]>(
    user?.memberships.map((m) => ({ workspaceId: m.workspaceId, role: m.role })) ??
      []
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function addMembership() {
    const used = new Set(memberships.map((m) => m.workspaceId));
    const next = workspaces.find((w) => !used.has(w.id));
    if (!next) return;
    setMemberships((prev) => [...prev, { workspaceId: next.id, role: "member" }]);
  }

  function updateMembership(index: number, patch: Partial<DraftMembership>) {
    setMemberships((prev) =>
      prev.map((m, i) => (i === index ? { ...m, ...patch } : m))
    );
  }

  function removeMembership(index: number) {
    setMemberships((prev) => prev.filter((_, i) => i !== index));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);

    const payload: Record<string, unknown> = {
      name,
      systemRole,
      memberships,
    };
    if (!isEdit) payload.email = email.trim().toLowerCase();
    if (password) payload.password = password;

    const url = isEdit ? `/api/admin/users/${user!.id}` : "/api/admin/users";
    const method = isEdit ? "PATCH" : "POST";

    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Error");
        setSaving(false);
        return;
      }
      onSaved();
    } catch {
      setError("Error");
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.4)" }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border p-5 shadow-lg"
        style={{ borderColor: "var(--border)", background: "var(--surface)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="mb-4 text-[15px] font-semibold">
          {isEdit ? t("admin.editUser") : t("admin.newUser")}
        </h3>

        <form onSubmit={onSubmit} className="flex flex-col gap-3">
          <Field label={t("admin.name")}>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-md border px-3 py-2 text-[14px] outline-none"
              style={{ borderColor: "var(--border)", background: "var(--bg)" }}
            />
          </Field>

          <Field label={t("admin.email")}>
            <input
              type="email"
              value={email}
              disabled={isEdit}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-md border px-3 py-2 text-[14px] outline-none disabled:opacity-60"
              style={{ borderColor: "var(--border)", background: "var(--bg)" }}
            />
          </Field>

          <Field
            label={t("admin.password")}
            hint={isEdit ? t("admin.passwordEditHint") : t("admin.passwordHint")}
          >
            <input
              type="password"
              value={password}
              autoComplete="new-password"
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-md border px-3 py-2 text-[14px] outline-none"
              style={{ borderColor: "var(--border)", background: "var(--bg)" }}
            />
          </Field>

          <Field label={t("admin.role")}>
            <select
              value={systemRole}
              onChange={(e) => setSystemRole(e.target.value)}
              className="w-full rounded-md border px-3 py-2 text-[14px] outline-none"
              style={{ borderColor: "var(--border)", background: "var(--bg)" }}
            >
              <option value="MEMBER">{t("admin.roleMember")}</option>
              <option value="ADMIN">{t("admin.roleAdmin")}</option>
            </select>
          </Field>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <span className="text-[12px] font-medium" style={{ color: "var(--muted)" }}>
                {t("admin.memberships")}
              </span>
              <button
                type="button"
                onClick={addMembership}
                disabled={memberships.length >= workspaces.length}
                className="text-[12px] font-medium disabled:opacity-40"
                style={{ color: "var(--accent)" }}
              >
                {t("admin.addMembership")}
              </button>
            </div>
            <div className="flex flex-col gap-2">
              {memberships.map((m, i) => (
                <div key={i} className="flex items-center gap-2">
                  <select
                    value={m.workspaceId}
                    onChange={(e) => updateMembership(i, { workspaceId: e.target.value })}
                    className="flex-1 rounded-md border px-2 py-1.5 text-[13px] outline-none"
                    style={{ borderColor: "var(--border)", background: "var(--bg)" }}
                  >
                    {workspaces.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={m.role}
                    onChange={(e) => updateMembership(i, { role: e.target.value })}
                    className="rounded-md border px-2 py-1.5 text-[13px] outline-none"
                    style={{ borderColor: "var(--border)", background: "var(--bg)" }}
                  >
                    <option value="member">{t("admin.member")}</option>
                    <option value="owner">{t("admin.owner")}</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => removeMembership(i)}
                    className="text-[12px]"
                    style={{ color: "var(--danger)" }}
                  >
                    {t("admin.remove")}
                  </button>
                </div>
              ))}
            </div>
          </div>

          {error && (
            <div
              className="rounded-md px-3 py-2 text-[13px]"
              style={{ background: "var(--danger-soft)", color: "var(--danger)" }}
              role="alert"
            >
              {error}
            </div>
          )}

          <div className="mt-1 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border px-3 py-1.5 text-[13px] font-medium"
              style={{ borderColor: "var(--border)" }}
            >
              {t("admin.cancel")}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-md px-3 py-1.5 text-[13px] font-medium disabled:opacity-60"
              style={{ background: "var(--accent)", color: "var(--accent-fg)" }}
            >
              {saving ? t("admin.saving") : isEdit ? t("admin.save") : t("admin.create")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[12px] font-medium" style={{ color: "var(--muted)" }}>
        {label}
        {hint && (
          <span className="ml-1 font-normal" style={{ opacity: 0.8 }}>
            — {hint}
          </span>
        )}
      </span>
      {children}
    </label>
  );
}
