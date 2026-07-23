import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth/guard";
import { hashPassword } from "@/lib/auth/password";
import {
  MIN_PASSWORD_LENGTH,
  isSystemRole,
  isValidEmail,
  normalizeMemberships,
} from "@/lib/admin/user-input";
import { serializeUser, USER_INCLUDE } from "@/lib/admin/serialize-user";

/** GET /api/admin/users — every user with their workspace memberships. */
export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const users = await prisma.user.findMany({
    orderBy: { createdAt: "asc" },
    include: USER_INCLUDE,
  });

  return NextResponse.json({ users: users.map(serializeUser) });
}

/**
 * POST /api/admin/users — create a user. Admin-only.
 * Body: { name, email, password, systemRole?, memberships?: [{workspaceId, role}] }
 */
export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const systemRole = isSystemRole(body.systemRole) ? body.systemRole : "MEMBER";

  if (!name || !email) {
    return NextResponse.json(
      { error: "Name and email are required" },
      { status: 400 }
    );
  }
  if (!isValidEmail(email)) {
    return NextResponse.json({ error: "Invalid email" }, { status: 400 });
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return NextResponse.json(
      { error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` },
      { status: 400 }
    );
  }

  const memberships = normalizeMemberships(body.memberships);
  if (memberships === null) {
    return NextResponse.json({ error: "Invalid memberships" }, { status: 400 });
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return NextResponse.json(
      { error: "A user with that email already exists" },
      { status: 409 }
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

  const passwordHash = await hashPassword(password);

  const user = await prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
      systemRole,
      memberships: {
        create: memberships.map((m) => ({
          workspaceId: m.workspaceId,
          role: m.role,
        })),
      },
    },
    include: USER_INCLUDE,
  });

  return NextResponse.json({ user: serializeUser(user) }, { status: 201 });
}
