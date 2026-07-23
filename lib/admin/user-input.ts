/**
 * Shared validation for the admin user-management endpoints. Kept out of the
 * route files so both `POST /api/admin/users` and `PATCH /api/admin/users/[id]`
 * can use the same rules without importing from one another.
 */

export const SYSTEM_ROLES = ["ADMIN", "MEMBER"] as const;
export const WORKSPACE_ROLES = ["owner", "member"] as const;
export const MIN_PASSWORD_LENGTH = 8;

export type MembershipInput = { workspaceId: string; role: string };

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function isSystemRole(value: unknown): value is (typeof SYSTEM_ROLES)[number] {
  return typeof value === "string" && (SYSTEM_ROLES as readonly string[]).includes(value);
}

/**
 * Validate/normalize the `memberships` array. Returns the cleaned list, an
 * empty array if absent, or `null` if the shape is invalid.
 */
export function normalizeMemberships(raw: unknown): MembershipInput[] | null {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) return null;

  const out: MembershipInput[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== "object") return null;
    const workspaceId = (item as { workspaceId?: unknown }).workspaceId;
    const role = (item as { role?: unknown }).role;
    if (typeof workspaceId !== "string" || !workspaceId) return null;
    if (
      typeof role !== "string" ||
      !(WORKSPACE_ROLES as readonly string[]).includes(role)
    ) {
      return null;
    }
    if (seen.has(workspaceId)) continue; // dedupe by workspace
    seen.add(workspaceId);
    out.push({ workspaceId, role });
  }
  return out;
}
