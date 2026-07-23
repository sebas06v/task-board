import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser, requireBoardAccess } from "@/lib/auth/guard";

/**
 * GET /api/boards/[id]/tasks — tasks on a board.
 *
 * Fixed:
 *  - AuthN: 401 when unauthenticated.
 *  - Multitenancy: resolves board -> workspace and requires membership (404
 *    otherwise) before returning any tasks.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const { id: boardId } = await params;

  const access = await requireBoardAccess(auth.value, boardId);
  if (!access.ok) return access.response;

  const tasks = await prisma.task.findMany({
    where: { boardId },
    include: { assignee: true },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json({ tasks });
}

/**
 * POST /api/boards/[id]/tasks — create a task on a board.
 *
 * Fixed:
 *  - AuthN: 401 when unauthenticated.
 *  - Multitenancy: membership on the board's workspace is required before the
 *    write.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const { id: boardId } = await params;

  const access = await requireBoardAccess(auth.value, boardId);
  if (!access.ok) return access.response;

  const body = await request.json();
  const title = typeof body.title === "string" ? body.title.trim() : "";

  if (!title) {
    return NextResponse.json({ error: "Title is required" }, { status: 400 });
  }

  const task = await prisma.task.create({
    data: {
      title,
      boardId,
      status: "todo",
    },
    include: { assignee: true },
  });

  return NextResponse.json({ task }, { status: 201 });
}
