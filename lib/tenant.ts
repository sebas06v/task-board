import { prisma } from "@/lib/prisma";

/**
 * Tenant-scoped Prisma client.
 *
 * `forWorkspace(id)` returns a Prisma Client that automatically constrains
 * every query on the tenant-scoped models (`task`, `board`) to a single
 * workspace — the tenant. This is the enforcement layer that sits on top of
 * the `workspaceId` discriminator column:
 *
 *   - Reads (find*, count, aggregate, groupBy) get `where.workspaceId = id`
 *     merged in, so they can only ever see this tenant's rows.
 *   - Writes by id (update, delete) also get `where.workspaceId = id` merged
 *     in — possible on unique-by-id operations thanks to Prisma's
 *     `extendedWhereUnique`. A cross-tenant id simply matches no row (P2025),
 *     so it can't be mutated.
 *   - create / createMany get `data.workspaceId = id` stamped on, so new rows
 *     are always born into the right tenant.
 *
 * The upshot: even if a route handler forgets to filter by workspace, the data
 * layer still can't leak or mutate another tenant's rows. Defense in depth on
 * top of the membership guards.
 */
type MutableArgs = {
  where?: Record<string, unknown>;
  data?: Record<string, unknown> | Record<string, unknown>[];
  create?: Record<string, unknown>;
};

export function forWorkspace(workspaceId: string) {
  const scope = ({
    operation,
    args,
    query,
  }: {
    operation: string;
    args: MutableArgs;
    query: (args: MutableArgs) => Promise<unknown>;
  }) => {
    switch (operation) {
      case "create":
        if (args.data && !Array.isArray(args.data)) {
          args.data = { ...args.data, workspaceId };
        }
        break;

      case "createMany":
        if (Array.isArray(args.data)) {
          args.data = args.data.map((d) => ({ ...d, workspaceId }));
        } else if (args.data) {
          args.data = { ...args.data, workspaceId };
        }
        break;

      case "upsert":
        args.where = { ...(args.where ?? {}), workspaceId };
        if (args.create) args.create = { ...args.create, workspaceId };
        break;

      default:
        // find*, count, aggregate, groupBy, update, updateMany, delete,
        // deleteMany — all take a `where` filter (unique-by-id ops included,
        // via extendedWhereUnique).
        args.where = { ...(args.where ?? {}), workspaceId };
    }

    return query(args);
  };

  return prisma.$extends({
    name: "tenant-scope",
    query: {
      task: { $allOperations: scope },
      board: { $allOperations: scope },
    },
  });
}
