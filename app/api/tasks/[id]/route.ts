import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser, requireTaskAccess } from "@/lib/auth/guard";

const VALID_STATUSES = ["todo", "doing", "done"];

/**
 * PATCH /api/tasks/[id] — update a task.
 *
 * Fixed (was AuthN + IDOR):
 *  - AuthN: 401 when unauthenticated.
 *  - IDOR / multitenancy: resolves task -> board -> workspace and requires the
 *    caller to be a member (404 otherwise). Knowing/guessing a task id is no
 *    longer enough to edit it across workspace boundaries.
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

  const task = await prisma.task.update({
    where: { id: taskId },
    data,
    include: { assignee: true },
  });

  return NextResponse.json({ task });
}

/**
 * DELETE /api/tasks/[id] — delete a task.
 *
 * Fixed (was AuthN + IDOR):
 *  - AuthN: 401 when unauthenticated.
 *  - IDOR / multitenancy: membership on the task's workspace is verified before
 *    the delete.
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

  await prisma.task.delete({ where: { id: taskId } });

  return NextResponse.json({ ok: true });
}
