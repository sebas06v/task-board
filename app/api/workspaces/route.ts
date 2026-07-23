import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth/guard";

/**
 * GET /api/workspaces — the workspaces the caller can see.
 *
 * Fixed:
 *  - AuthN: rejects unauthenticated requests with 401 (via requireUser()).
 *  - Multitenancy: returns only workspaces the caller has a Membership for.
 *    Platform admins get all of them.
 */
export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const user = auth.value;

  const workspaces = await prisma.workspace.findMany({
    where:
      user.systemRole === "ADMIN"
        ? undefined
        : { memberships: { some: { userId: user.id } } },
    orderBy: { name: "asc" },
  });

  return NextResponse.json({ workspaces, currentUserId: user.id });
}
