import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser, requireMembership } from "@/lib/auth/guard";

/**
 * GET /api/workspaces/[id]/boards — boards in a workspace.
 *
 * Fixed:
 *  - AuthN: 401 when unauthenticated.
 *  - Multitenancy: 404 unless the caller is a member of this workspace, so a
 *    non-member can't list (or even confirm the existence of) its boards.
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

  const boards = await prisma.board.findMany({
    where: { workspaceId },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json({ boards });
}
