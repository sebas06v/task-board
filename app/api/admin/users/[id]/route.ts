import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth/guard";
import { hashPassword } from "@/lib/auth/password";
import {
  MIN_PASSWORD_LENGTH,
  isSystemRole,
  normalizeMemberships,
} from "@/lib/admin/user-input";
import { serializeUser, USER_INCLUDE } from "@/lib/admin/serialize-user";

async function countOtherAdmins(exceptUserId: string): Promise<number> {
  return prisma.user.count({
    where: { systemRole: "ADMIN", id: { not: exceptUserId } },
  });
}

/**
 * PATCH /api/admin/users/[id] — update a user. Admin-only.
 * Body may include: { name?, systemRole?, password?, memberships? }
 *
 * Guards against footguns:
 *  - Can't demote the last remaining admin.
 *  - Changing systemRole or password bumps tokenVersion, instantly
 *    invalidating that user's existing sessions.
 */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { id } = await params;

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const data: {
    name?: string;
    systemRole?: string;
    passwordHash?: string;
    tokenVersion?: { increment: number };
  } = {};

  if (typeof body.name === "string" && body.name.trim()) {
    data.name = body.name.trim();
  }

  if (body.systemRole !== undefined) {
    if (!isSystemRole(body.systemRole)) {
      return NextResponse.json({ error: "Invalid role" }, { status: 400 });
    }
    // Prevent removing the last admin.
    if (
      target.systemRole === "ADMIN" &&
      body.systemRole !== "ADMIN" &&
      (await countOtherAdmins(target.id)) === 0
    ) {
      return NextResponse.json(
        { error: "Cannot demote the last admin" },
        { status: 400 }
      );
    }
    if (body.systemRole !== target.systemRole) {
      data.systemRole = body.systemRole;
      data.tokenVersion = { increment: 1 }; // role change → re-login
    }
  }

  if (body.password !== undefined) {
    if (typeof body.password !== "string" || body.password.length < MIN_PASSWORD_LENGTH) {
      return NextResponse.json(
        { error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` },
        { status: 400 }
      );
    }
    data.passwordHash = await hashPassword(body.password);
    data.tokenVersion = { increment: 1 }; // password change → invalidate sessions
  }

  // Memberships: when provided, replace the whole set for this user.
  let memberships = null as ReturnType<typeof normalizeMemberships>;
  if (body.memberships !== undefined) {
    memberships = normalizeMemberships(body.memberships);
    if (memberships === null) {
      return NextResponse.json(
        { error: "Invalid memberships" },
        { status: 400 }
      );
    }
    if (memberships.length > 0) {
      const ids = memberships.map((m) => m.workspaceId);
      const found = await prisma.workspace.count({ where: { id: { in: ids } } });
      if (found !== new Set(ids).size) {
        return NextResponse.json(
          { error: "One or more workspaces do not exist" },
          { status: 400 }
        );
      }
    }
  }

  const membershipsToSet = memberships;
  const updated = await prisma.$transaction(async (tx) => {
    if (Object.keys(data).length > 0) {
      await tx.user.update({ where: { id }, data });
    }
    if (membershipsToSet !== null) {
      await tx.membership.deleteMany({ where: { userId: id } });
      if (membershipsToSet.length > 0) {
        await tx.membership.createMany({
          data: membershipsToSet.map((m) => ({
            userId: id,
            workspaceId: m.workspaceId,
            role: m.role,
          })),
        });
      }
    }
    return tx.user.findUnique({ where: { id }, include: USER_INCLUDE });
  });

  return NextResponse.json({ user: serializeUser(updated!) });
}

/**
 * DELETE /api/admin/users/[id] — delete a user. Admin-only.
 * Refuses to delete yourself or the last admin.
 */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { id } = await params;

  if (id === auth.value.id) {
    return NextResponse.json(
      { error: "You can't delete your own account" },
      { status: 400 }
    );
  }

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (target.systemRole === "ADMIN" && (await countOtherAdmins(target.id)) === 0) {
    return NextResponse.json(
      { error: "Cannot delete the last admin" },
      { status: 400 }
    );
  }

  // Memberships and assigned tasks cascade/null via the schema relations.
  await prisma.user.delete({ where: { id } });

  return NextResponse.json({ ok: true });
}
