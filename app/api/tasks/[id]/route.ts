import { NextResponse } from "next/server";
import { requireUser, requireTaskAccess } from "@/lib/auth/guard";
import { forWorkspace } from "@/lib/tenant";

const VALID_STATUSES = ["todo", "doing", "done"];

/**
 * PATCH /api/tasks/[id] — update a task.
 *
 *  - AuthN: 401 when unauthenticated.
 *  - IDOR / multitenancy: the task's workspace is read from its discriminator
 *    column and membership is verified; the update then runs through the
 *    tenant-scoped client, which merges `workspaceId` into the where clause —
 *    a cross-tenant id matches no row.
 */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const { id: taskId } = await params;

  const access = await requireTaskAccess(auth.value, taskId);
  if (!access.ok) return access.response;

  const body = await request.json();

  const data: { title?: string; status?: string; assigneeId?: string | null } =
    {};

  if (typeof body.title === "string" && body.title.trim()) {
    data.title = body.title.trim();
  }
  if (typeof body.status === "string" && VALID_STATUSES.includes(body.status)) {
    data.status = body.status;
  }
  if (body.assigneeId === null || typeof body.assigneeId === "string") {
    data.assigneeId = body.assigneeId;
  }

  const db = forWorkspace(access.value.workspaceId);
  const task = await db.task.update({
    where: { id: taskId },
    data,
    include: { assignee: true },
  });

  return NextResponse.json({ task });
}

/**
 * DELETE /api/tasks/[id] — delete a task.
 *
 *  - AuthN: 401 when unauthenticated.
 *  - IDOR / multitenancy: membership on the task's workspace is verified and
 *    the delete runs tenant-scoped.
 */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const { id: taskId } = await params;

  const access = await requireTaskAccess(auth.value, taskId);
  if (!access.ok) return access.response;

  const db = forWorkspace(access.value.workspaceId);
  await db.task.delete({ where: { id: taskId } });

  return NextResponse.json({ ok: true });
}
