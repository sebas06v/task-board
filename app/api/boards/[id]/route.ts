import { NextResponse } from "next/server";
import { requireUser, requireBoardAccess } from "@/lib/auth/guard";
import { forWorkspace } from "@/lib/tenant";

/**
 * DELETE /api/boards/[id] — delete a board. Owner-only.
 *
 *  - AuthN: 401 when unauthenticated.
 *  - Multitenancy: 404 unless the caller belongs to the board's workspace; the
 *    delete runs through the tenant-scoped client (workspaceId merged into the
 *    where clause).
 *  - AuthZ: 403 unless the caller's role on that workspace is "owner"
 *    (platform admins are treated as owners).
 */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const { id: boardId } = await params;

  const access = await requireBoardAccess(auth.value, boardId);
  if (!access.ok) return access.response;

  if (access.value.role !== "owner") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const db = forWorkspace(access.value.workspaceId);
  await db.board.delete({ where: { id: boardId } });

  return NextResponse.json({ ok: true });
}
