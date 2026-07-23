import { SignJWT, jwtVerify } from "jose";

/**
 * JWT signing/verification with `jose`. `jose` runs on the Edge runtime, so
 * this module is safe to import from `middleware.ts` — do NOT import Prisma or
 * anything Node-only here.
 *
 * The token is a stateless bearer credential carried in an httpOnly cookie.
 * It embeds enough to make coarse authz decisions at the edge (systemRole)
 * without a DB round-trip, plus a `tokenVersion` that the data layer checks
 * against the DB to support revocation.
 */

const ISSUER = "task-board";
const AUDIENCE = "task-board-web";

// Name of the httpOnly cookie carrying the session JWT. Declared here (an
// Edge-safe module) so `middleware.ts` can read it without pulling in Prisma.
export const SESSION_COOKIE = "tb_session";

// 7 days. Kept in seconds so it can double as the cookie's Max-Age.
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

export type SystemRole = "ADMIN" | "MEMBER";

export type SessionClaims = {
  sub: string; // user id
  email: string;
  name: string;
  systemRole: SystemRole;
  tokenVersion: number;
};

function getSecretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error(
      "JWT_SECRET is missing or too short — set a strong value in .env"
    );
  }
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(claims: SessionClaims): Promise<string> {
  return new SignJWT({
    email: claims.email,
    name: claims.name,
    systemRole: claims.systemRole,
    tokenVersion: claims.tokenVersion,
  })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(claims.sub)
    .setIssuedAt()
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(getSecretKey());
}

/**
 * Verifies signature, issuer, audience and expiry. Returns the typed claims,
 * or `null` for any invalid/expired/malformed token — callers must treat
 * `null` as "unauthenticated". Never throws on a bad token.
 */
export async function verifySessionToken(
  token: string
): Promise<SessionClaims | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey(), {
      issuer: ISSUER,
      audience: AUDIENCE,
    });

    if (typeof payload.sub !== "string") return null;

    return {
      sub: payload.sub,
      email: typeof payload.email === "string" ? payload.email : "",
      name: typeof payload.name === "string" ? payload.name : "",
      systemRole: payload.systemRole === "ADMIN" ? "ADMIN" : "MEMBER",
      tokenVersion:
        typeof payload.tokenVersion === "number" ? payload.tokenVersion : 0,
    };
  } catch {
    return null;
  }
}
