"use client";

import { useState } from "react";
import { useT } from "@/lib/i18n/context";
import type { CurrentUser } from "@/lib/types";
import { ThemeToggle } from "./ThemeToggle";
import { LangToggle } from "./LangToggle";

export function TopBar({ user }: { user: CurrentUser }) {
  const t = useT();
  const [signingOut, setSigningOut] = useState(false);
  const isAdmin = user.systemRole === "ADMIN";

  async function signOut() {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      window.location.assign("/login");
    }
  }

  return (
    <header
      className="flex items-center justify-between gap-4 border-b px-4 py-2.5 shrink-0"
      style={{ borderColor: "var(--border)", background: "var(--surface)" }}
    >
      <div className="flex items-center gap-3 min-w-0">
        <span className="font-semibold text-[15px] tracking-tight shrink-0">
          {t("app.name")}
        </span>
        <span
          className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium truncate"
          style={{ background: "var(--accent-soft)", color: "var(--accent)" }}
          title={t("banner.signedInAs", { name: user.name })}
        >
          <span
            className="inline-block h-1.5 w-1.5 rounded-full shrink-0"
            style={{ background: "var(--accent)" }}
            aria-hidden
          />
          {t("banner.signedInAs", { name: user.name })}
        </span>
        {isAdmin && (
          <span
            className="rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide shrink-0"
            style={{ background: "var(--surface-2)", color: "var(--muted)" }}
          >
            {t("banner.adminBadge")}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {isAdmin && (
          <a
            href="/admin/users"
            className="rounded-md px-2.5 py-1.5 text-[13px] font-medium hover:opacity-80"
            style={{ color: "var(--accent)" }}
          >
            {t("admin.nav")}
          </a>
        )}
        <LangToggle />
        <ThemeToggle />
        <button
          type="button"
          onClick={signOut}
          disabled={signingOut}
          className="rounded-md border px-2.5 py-1.5 text-[13px] font-medium hover:opacity-80 disabled:opacity-60"
          style={{ borderColor: "var(--border)", color: "var(--text)" }}
        >
          {t("auth.signOut")}
        </button>
      </div>
    </header>
  );
}
