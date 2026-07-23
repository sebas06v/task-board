import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth/jwt";

/**
 * Edge proxy (Next 16's successor to `middleware`) — the first line of
 * defense. It runs before every matched request and enforces *authentication*
 * coarsely; fine-grained authorization (workspace membership, ownership) stays
 * in the per-route guards, which have DB access.
 *
 *  - Unauthenticated API request        -> 401 JSON
 *  - Unauthenticated page request       -> redirect to /login?next=<path>
 *  - Non-admin hitting an /admin page    -> redirect to /
 *
 * `/login` and `/api/auth/*` stay public so users can actually sign in.
 * Token version / revocation is NOT checked here (no DB at the edge) — that's
 * enforced in getSessionUser() at the data layer.
 */

const PUBLIC_PATHS = ["/login"];
const PUBLIC_API_PREFIXES = ["/api/auth/"];

function isPublic(pathname: string): boolean {
  if (PUBLIC_PATHS.includes(pathname)) return true;
  return PUBLIC_API_PREFIXES.some((p) => pathname.startsWith(p));
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isApi = pathname.startsWith("/api/");

  if (isPublic(pathname)) return NextResponse.next();

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const claims = token ? await verifySessionToken(token) : null;

  if (!claims) {
    if (isApi) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const loginUrl = new URL("/login", request.url);
    if (pathname !== "/") loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Admin console (pages) is admin-only. `/api/admin/*` is left to its own
  // guard so it can return a proper 403 JSON instead of a redirect.
  if (pathname.startsWith("/admin") && claims.systemRole !== "ADMIN") {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  // Run on everything except Next internals and static assets.
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
