import { NextResponse } from "next/server";
import { requireUser, requireBoardAccess } from "@/lib/auth/guard";
import { forWorkspace } from "@/lib/tenant";

/**
 * GET /api/boards/[id]/tasks — tasks on a board.
 *
 *  - AuthN: 401 when unauthenticated.
 *  - Multitenancy: membership on the board's workspace is required (404
 *    otherwise), and the query runs through the tenant-scoped client so it
 *    can only ever return this workspace's tasks.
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

  const db = forWorkspace(access.value.workspaceId);
  const tasks = await db.task.findMany({
    where: { boardId },
    include: { assignee: true },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json({ tasks });
}

/**
 * POST /api/boards/[id]/tasks — create a task on a board.
 *
 *  - AuthN: 401 when unauthenticated.
 *  - Multitenancy: membership required; the tenant-scoped client stamps the
 *    correct `workspaceId` onto the new row automatically.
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

  const db = forWorkspace(access.value.workspaceId);
  const task = await db.task.create({
    // workspaceId is passed for type-safety; the tenant-scoped client also
    // re-stamps it, so it can never be set to another tenant's id.
    data: { title, boardId, status: "todo", workspaceId: access.value.workspaceId },
    include: { assignee: true },
  });

  return NextResponse.json({ task }, { status: 201 });
}
