import { NextResponse } from "next/server";
import { requireUser, requireMembership } from "@/lib/auth/guard";
import { forWorkspace } from "@/lib/tenant";

/**
 * GET /api/workspaces/[id]/boards — boards in a workspace.
 *
 *  - AuthN: 401 when unauthenticated.
 *  - Multitenancy: 404 unless the caller is a member of this workspace. The
 *    listing runs through the tenant-scoped client, so it is structurally
 *    limited to this workspace's boards.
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

  const db = forWorkspace(workspaceId);
  const boards = await db.board.findMany({ orderBy: { createdAt: "asc" } });

  return NextResponse.json({ boards });
}
