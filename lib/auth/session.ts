import "server-only";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  signSessionToken,
  verifySessionToken,
  type SystemRole,
} from "./jwt";

/**
 * Server-side session plumbing. This is the real replacement for the old
 * hardcoded `getCurrentUser()` stub: the current user is now derived from a
 * signed JWT in an httpOnly cookie, not a constant.
 */

export { SESSION_COOKIE };

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  systemRole: SystemRole;
};

const cookieOptions = {
  httpOnly: true, // unreadable from JS → mitigates token theft via XSS
  sameSite: "lax" as const, // sent on top-level navigations, blocks CSRF on cross-site POSTs
  secure: process.env.NODE_ENV === "production", // HTTPS-only outside local dev
  path: "/",
};

/** Mint a fresh token for `user` and attach it to the response cookie. */
export async function attachSessionCookie(
  res: NextResponse,
  user: {
    id: string;
    email: string;
    name: string;
    systemRole: string;
    tokenVersion: number;
  }
): Promise<void> {
  const token = await signSessionToken({
    sub: user.id,
    email: user.email,
    name: user.name,
    systemRole: user.systemRole === "ADMIN" ? "ADMIN" : "MEMBER",
    tokenVersion: user.tokenVersion,
  });

  res.cookies.set(SESSION_COOKIE, token, {
    ...cookieOptions,
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

/** Clear the session cookie (logout). */
export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE, "", { ...cookieOptions, maxAge: 0 });
}

/**
 * Resolve the current authenticated user, or `null` if the request carries no
 * valid session. Verifies the JWT, then confirms the user still exists and the
 * token's `tokenVersion` matches the DB — so a password change or admin-forced
 * logout instantly invalidates previously issued tokens.
 */
export async function getSessionUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const claims = await verifySessionToken(token);
  if (!claims) return null;

  const user = await prisma.user.findUnique({
    where: { id: claims.sub },
    select: {
      id: true,
      email: true,
      name: true,
      systemRole: true,
      tokenVersion: true,
    },
  });

  if (!user) return null;
  if (user.tokenVersion !== claims.tokenVersion) return null;

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    systemRole: user.systemRole === "ADMIN" ? "ADMIN" : "MEMBER",
  };
}
