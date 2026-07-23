import "server-only";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, type SessionUser } from "./session";

/**
 * Route-handler authorization guards. Each returns a discriminated union so a
 * handler can bail out with the right HTTP status in one line:
 *
 *   const auth = await requireUser();
 *   if (!auth.ok) return auth.response;
 *   const user = auth.value;
 *
 * Design choices:
 *  - Unauthenticated  -> 401 (you haven't proven who you are).
 *  - Not a member     -> 404 (don't even confirm the resource exists — avoids
 *                         leaking valid ids across tenants).
 *  - Member, wrong role -> 403 (you exist here but lack the privilege).
 *  - systemRole ADMIN bypasses tenant membership: it's the platform superuser.
 */

type Guard<T> =
  | { ok: true; value: T }
  | { ok: false; response: NextResponse };

const unauthorized = () =>
  NextResponse.json({ error: "Unauthorized" }, { status: 401 });
const forbidden = () =>
  NextResponse.json({ error: "Forbidden" }, { status: 403 });
const notFound = () =>
  NextResponse.json({ error: "Not found" }, { status: 404 });

/** Requires any authenticated user. */
export async function requireUser(): Promise<Guard<SessionUser>> {
  const user = await getSessionUser();
  if (!user) return { ok: false, response: unauthorized() };
  return { ok: true, value: user };
}

/** Requires an authenticated platform admin (systemRole === "ADMIN"). */
export async function requireAdmin(): Promise<Guard<SessionUser>> {
  const user = await getSessionUser();
  if (!user) return { ok: false, response: unauthorized() };
  if (user.systemRole !== "ADMIN") return { ok: false, response: forbidden() };
  return { ok: true, value: user };
}

/**
 * Requires that `user` is a member of `workspaceId`. Returns the user's role
 * on that workspace. Admins bypass the check and are treated as "owner".
 */
export async function requireMembership(
  user: SessionUser,
  workspaceId: string
): Promise<Guard<{ role: string }>> {
  if (user.systemRole === "ADMIN") return { ok: true, value: { role: "owner" } };

  const membership = await prisma.membership.findUnique({
    where: { userId_workspaceId: { userId: user.id, workspaceId } },
    select: { role: true },
  });

  // 404, not 403: a non-member must not be able to tell a real workspace id
  // from a fake one.
  if (!membership) return { ok: false, response: notFound() };
  return { ok: true, value: { role: membership.role } };
}

/**
 * Requires that `user` is an **owner** of `workspaceId`. Non-members get 404
 * (resource hidden); members who aren't owners get 403 (known but forbidden).
 */
export async function requireWorkspaceOwner(
  user: SessionUser,
  workspaceId: string
): Promise<Guard<{ role: string }>> {
  const membership = await requireMembership(user, workspaceId);
  if (!membership.ok) return membership;
  if (membership.value.role !== "owner") {
    return { ok: false, response: forbidden() };
  }
  return membership;
}

/**
 * Resolves the workspace a board belongs to, then enforces membership. Returns
 * the workspaceId and the caller's role. Used by board- and task-scoped routes
 * where the workspace isn't in the URL. Missing board -> 404.
 */
export async function requireBoardAccess(
  user: SessionUser,
  boardId: string
): Promise<Guard<{ workspaceId: string; role: string }>> {
  const board = await prisma.board.findUnique({
    where: { id: boardId },
    select: { workspaceId: true },
  });
  if (!board) return { ok: false, response: notFound() };

  const membership = await requireMembership(user, board.workspaceId);
  if (!membership.ok) return membership;
  return {
    ok: true,
    value: { workspaceId: board.workspaceId, role: membership.value.role },
  };
}

/**
 * Resolves a task to its workspace, then enforces membership. This is the fix
 * for the IDOR on /api/tasks/[id]: knowing a task id is no longer enough to
 * touch it — you must belong to its workspace. Missing task -> 404.
 *
 * Since Part 2 added the `workspaceId` tenant discriminator directly on Task,
 * this reads a single indexed column instead of joining through the board.
 */
export async function requireTaskAccess(
  user: SessionUser,
  taskId: string
): Promise<Guard<{ workspaceId: string; role: string }>> {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    select: { workspaceId: true },
  });
  if (!task) return { ok: false, response: notFound() };

  const membership = await requireMembership(user, task.workspaceId);
  if (!membership.ok) return membership;
  return {
    ok: true,
    value: { workspaceId: task.workspaceId, role: membership.value.role },
  };
}
