import { Prisma } from "@prisma/client";

/**
 * Shared Prisma `include` + serializer for admin user payloads, so the list,
 * create and update endpoints all return the exact same shape. Note we never
 * select `passwordHash` — it must never leave the server.
 */
export const USER_INCLUDE = {
  memberships: { include: { workspace: true } },
} satisfies Prisma.UserInclude;

type UserWithMemberships = Prisma.UserGetPayload<{ include: typeof USER_INCLUDE }>;

export type AdminUserDTO = {
  id: string;
  name: string;
  email: string;
  systemRole: string;
  createdAt: Date;
  memberships: { workspaceId: string; workspaceName: string; role: string }[];
};

export function serializeUser(user: UserWithMemberships): AdminUserDTO {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    systemRole: user.systemRole,
    createdAt: user.createdAt,
    memberships: user.memberships.map((m) => ({
      workspaceId: m.workspaceId,
      workspaceName: m.workspace.name,
      role: m.role,
    })),
  };
}
