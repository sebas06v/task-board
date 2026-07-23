import { getSessionUser, type SessionUser } from "@/lib/auth/session";

/**
 * ============================================================================
 *  AUTH SEAM — now backed by real JWT sessions.
 * ============================================================================
 *
 * This used to be a hardcoded stub that always returned Ana. It now delegates
 * to `getSessionUser()`, which reads the signed JWT from the httpOnly session
 * cookie, verifies it, and confirms the user still exists with a matching
 * token version.
 *
 * It returns `SessionUser | null`. Callers (route handlers, server components)
 * MUST handle `null` as "unauthenticated" — API routes should use the guards
 * in `lib/auth/guard.ts` (which return a 401), and server components should
 * redirect to `/login`.
 * ============================================================================
 */
export async function getCurrentUser(): Promise<SessionUser | null> {
  return getSessionUser();
}

export type { SessionUser };
