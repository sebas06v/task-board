"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n/context";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LangToggle } from "@/components/LangToggle";

export default function LoginPage() {
  const t = useT();
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError(t("auth.required"));
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      if (!res.ok) {
        setError(t("auth.invalidCredentials"));
        setSubmitting(false);
        return;
      }

      const next =
        new URLSearchParams(window.location.search).get("next") || "/";
      // Full navigation so the server re-reads the new session cookie.
      window.location.assign(next.startsWith("/") ? next : "/");
    } catch {
      setError(t("auth.invalidCredentials"));
      setSubmitting(false);
    }
  }

  return (
    <div
      className="flex min-h-screen flex-col items-center justify-center px-4"
      style={{ background: "var(--bg)" }}
    >
      <div className="absolute right-4 top-4 flex items-center gap-2">
        <LangToggle />
        <ThemeToggle />
      </div>

      <div
        className="w-full max-w-sm rounded-xl border p-6 shadow-sm"
        style={{
          borderColor: "var(--border)",
          background: "var(--surface)",
          boxShadow: "var(--shadow-card)",
        }}
      >
        <div className="mb-5">
          <h1 className="text-[18px] font-semibold tracking-tight">
            {t("app.name")}
          </h1>
          <p className="mt-1 text-[13px]" style={{ color: "var(--muted)" }}>
            {t("auth.loginSubtitle")}
          </p>
        </div>

        <form onSubmit={onSubmit} className="flex flex-col gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-[12px] font-medium" style={{ color: "var(--muted)" }}>
              {t("auth.email")}
            </span>
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="rounded-md border px-3 py-2 text-[14px] outline-none"
              style={{ borderColor: "var(--border)", background: "var(--bg)" }}
              autoFocus
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[12px] font-medium" style={{ color: "var(--muted)" }}>
              {t("auth.password")}
            </span>
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="rounded-md border px-3 py-2 text-[14px] outline-none"
              style={{ borderColor: "var(--border)", background: "var(--bg)" }}
            />
          </label>

          {error && (
            <div
              className="rounded-md px-3 py-2 text-[13px]"
              style={{ background: "var(--danger-soft)", color: "var(--danger)" }}
              role="alert"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="mt-1 rounded-md px-3 py-2 text-[14px] font-medium transition-opacity disabled:opacity-60"
            style={{ background: "var(--accent)", color: "var(--accent-fg)" }}
          >
            {submitting ? t("auth.signingIn") : t("auth.signIn")}
          </button>
        </form>
      </div>
    </div>
  );
}
