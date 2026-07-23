# Team Task Board — with JWT auth, RBAC & a user-management console

A Trello-lite team task board built with **Next.js (App Router)**, **Prisma**, and
**SQLite** — boards, drag-and-drop cards, light/dark theme, EN/ES UI.

This is the **secured** build of the BLD15N Module 05 starter. The starter shipped
with no authentication and no multitenancy; this branch closes all of it and adds a
real admin console on top:

- **Authentication (JWT)** — email + password login, passwords hashed with bcrypt,
  a signed JWT carried in an **httpOnly** cookie. An Edge proxy rejects
  unauthenticated requests (401 for API, redirect to `/login` for pages).
- **Multitenancy** — every workspace/board/task query verifies the caller has a
  `Membership` for the relevant workspace. Cross-tenant reads/writes (including the
  task IDOR) now return `404`.
- **Authorization (RBAC)** — two role layers:
  - **Global `systemRole`** (`ADMIN` | `MEMBER`) — admins reach the `/admin` user
    console and act as a platform superuser.
  - **Per-workspace `Membership.role`** (`owner` | `member`) — owner-only actions
    (e.g. deleting a board) return `403` for regular members.
- **User-management console** (`/admin/users`) — an admin can **create and delete
  users**, set their **global role**, reset passwords, and assign **workspace
  memberships with a role** per workspace. Includes anti-lockout guards (you can't
  delete your own account or remove the last admin).

## Architecture

```
proxy.ts                      # Edge auth gate: 401 on API, redirect on pages, /admin=ADMIN
lib/auth/
  jwt.ts                      # jose sign/verify (Edge-safe); cookie name + TTL
  password.ts                 # bcrypt hash/verify
  session.ts                  # cookie <-> user, tokenVersion revocation check
  guard.ts                    # requireUser / requireAdmin / requireMembership / ...
lib/tenant.ts                 # forWorkspace(id): tenant-scoped Prisma client
lib/current-user.ts           # getCurrentUser() → real session (was a hardcoded stub)
app/login/                    # login screen
app/admin/users/              # admin console (page + UsersAdmin client component)
app/api/auth/{login,logout,me}
app/api/admin/users, users/[id], workspaces
app/api/**                    # all board/task/workspace routes, now guarded
```

**Token revocation:** each JWT embeds a `tokenVersion`. Changing a password or a
user's global role bumps `User.tokenVersion`, so previously issued tokens stop
validating on their next request — an instant "log out everywhere".

### Multitenancy: tenant discriminator + auto-scoping

The **workspace is the tenant**. Beyond the per-request membership guards, tenant
isolation is enforced structurally in the database:

- **Discriminator column** — `Task` carries a denormalized `workspaceId` (it
  always equals `board.workspaceId`), indexed. Every tenant-scoped row therefore
  knows its tenant with no join. The migration that adds it backfills existing
  rows from their board.
- **Auto-scoping client** — `forWorkspace(id)` (in `lib/tenant.ts`) is a Prisma
  Client extension that merges `where.workspaceId = id` into every read/update/
  delete on `task`/`board` (unique-by-id ops included, via Prisma's
  `extendedWhereUnique`) and stamps `data.workspaceId = id` on creates. A route
  that forgets to filter *still* can't leak or mutate another tenant's rows — a
  cross-tenant id simply matches no row. Defense in depth on top of the guards.

## Running it

```bash
npm install
cp .env.example .env          # then set a strong JWT_SECRET (see the file)
npx prisma migrate dev        # creates prisma/dev.db and applies the schema
npm run seed                  # wipes and reseeds demo data + prints credentials
npm run dev                   # http://localhost:3000
```

Generate a strong secret for `.env`:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

The dev server needs Node 18.18+ (Next.js requirement).

### Seed accounts

| Email | Password | Access |
|---|---|---|
| `admin@taskboard.test` | `admin1234` | **ADMIN** — `/admin/users` console + superuser |
| `ana@acme.test` | `password123` | Owner of Acme |
| `beto@acme.test` | `password123` | Member of Acme |
| `carla@globex.test` | `password123` | Owner of Globex |

Nobody except the admin belongs to more than one workspace, which is what makes the
tenant isolation observable.

## Verifying the security properties

```bash
# 1. No session → 401
curl -i http://localhost:3000/api/workspaces          # 401

# 2. Log in (stores the httpOnly cookie in a jar)
curl -c jar.txt -X POST http://localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"ana@acme.test","password":"password123"}'

# 3. Ana only sees Acme
curl -b jar.txt http://localhost:3000/api/workspaces

# 4. Ana cannot read Globex (the original leak) → 404
curl -i -b jar.txt http://localhost:3000/api/workspaces/<globex-id>/boards
```

See [`EXERCISE.md`](./EXERCISE.md) for the original assignment and
[`VULN_MAP.md`](./VULN_MAP.md) for the list of issues that were closed.

## Stack

- Next.js (App Router, TypeScript), route handlers under `app/api/**`
- Prisma ORM + SQLite (`prisma/dev.db`, gitignored)
- `jose` (Edge-compatible JWT) + `bcryptjs` (password hashing)
- `@dnd-kit` for drag-and-drop
- Tailwind CSS, themed through CSS variables (light/dark/system)
- A small hand-rolled i18n dictionary (`es` default, `en` toggle in the top bar)
