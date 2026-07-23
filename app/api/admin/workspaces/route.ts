import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth/guard";

/**
 * GET /api/admin/workspaces — all workspaces, for the membership picker in the
 * admin user editor. Admin-only.
 */
export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const workspaces = await prisma.workspace.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });

  return NextResponse.json({ workspaces });
}
