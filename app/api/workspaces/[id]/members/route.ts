import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser, requireMembership } from "@/lib/auth/guard";

/**
 * GET /api/workspaces/[id]/members — members of a workspace (used to populate
 * the assignee dropdown).
 *
 * Fixed:
 *  - AuthN: 401 when unauthenticated.
 *  - Multitenancy: 404 unless the caller is a member, so the member roster of
 *    a workspace you don't belong to no longer leaks.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const { id: workspaceId } = await params;

  const membership = await requireMembership(auth.value, workspaceId);
  if (!membership.ok) return membership.response;

  const memberships = await prisma.membership.findMany({
    where: { workspaceId },
    include: { user: true },
    orderBy: { createdAt: "asc" },
  });

  const members = memberships.map((m) => ({
    id: m.user.id,
    name: m.user.name,
    email: m.user.email,
    role: m.role,
  }));

  return NextResponse.json({ members });
}
