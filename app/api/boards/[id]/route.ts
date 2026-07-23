import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser, requireBoardAccess } from "@/lib/auth/guard";

/**
 * DELETE /api/boards/[id] — delete a board. Owner-only.
 *
 * Fixed (was AuthN + multitenancy + AuthZ):
 *  - AuthN: 401 when unauthenticated.
 *  - Multitenancy: 404 unless the caller belongs to the board's workspace.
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

  await prisma.board.delete({ where: { id: boardId } });

  return NextResponse.json({ ok: true });
}
