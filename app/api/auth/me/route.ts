import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/guard";

/** GET /api/auth/me — the current user, or 401 if not signed in. */
export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  return NextResponse.json({ user: auth.value });
}
