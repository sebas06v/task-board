import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

// Shared demo password for every seeded account (min length 8). Change it in
// production seeds — these are for local development only.
const DEMO_PASSWORD = "password123";
const ADMIN_PASSWORD = "admin1234";

async function main() {
  // Clear existing data (SQLite dev database, safe to wipe on reseed).
  await prisma.task.deleteMany();
  await prisma.board.deleteMany();
  await prisma.membership.deleteMany();
  await prisma.workspace.deleteMany();
  await prisma.user.deleteMany();

  const demoHash = await bcrypt.hash(DEMO_PASSWORD, 12);
  const adminHash = await bcrypt.hash(ADMIN_PASSWORD, 12);

  // Platform admin — can access the /admin users console and, as superuser,
  // any workspace. Not a member of any workspace by design.
  const admin = await prisma.user.create({
    data: {
      email: "admin@taskboard.test",
      name: "Admin",
      passwordHash: adminHash,
      systemRole: "ADMIN",
    },
  });

  const ana = await prisma.user.create({
    data: { email: "ana@acme.test", name: "Ana", passwordHash: demoHash },
  });
  const beto = await prisma.user.create({
    data: { email: "beto@acme.test", name: "Beto", passwordHash: demoHash },
  });
  const carla = await prisma.user.create({
    data: { email: "carla@globex.test", name: "Carla", passwordHash: demoHash },
  });

  const acme = await prisma.workspace.create({ data: { name: "Acme" } });
  const globex = await prisma.workspace.create({ data: { name: "Globex" } });

  // Nobody belongs to both workspaces — any UI/API that shows both
  // workspaces' data to a single user is proof the tenant filter is missing.
  await prisma.membership.create({
    data: { userId: ana.id, workspaceId: acme.id, role: "owner" },
  });
  await prisma.membership.create({
    data: { userId: beto.id, workspaceId: acme.id, role: "member" },
  });
  await prisma.membership.create({
    data: { userId: carla.id, workspaceId: globex.id, role: "owner" },
  });

  const acmeBoardLaunch = await prisma.board.create({
    data: { name: "Product Launch", workspaceId: acme.id },
  });
  const acmeBoardOps = await prisma.board.create({
    data: { name: "Operations", workspaceId: acme.id },
  });

  const globexBoardRoadmap = await prisma.board.create({
    data: { name: "Q3 Roadmap", workspaceId: globex.id },
  });
  const globexBoardSupport = await prisma.board.create({
    data: { name: "Customer Support", workspaceId: globex.id },
  });

  // Each task carries its tenant discriminator (workspaceId) directly. It must
  // always match the board's workspace — the acme* boards live in Acme, the
  // globex* boards live in Globex.
  await prisma.task.createMany({
    data: [
      {
        title: "Draft landing page copy",
        status: "done",
        boardId: acmeBoardLaunch.id,
        workspaceId: acme.id,
        assigneeId: ana.id,
      },
      {
        title: "Revisar traducciones del sitio",
        status: "doing",
        boardId: acmeBoardLaunch.id,
        workspaceId: acme.id,
        assigneeId: beto.id,
      },
      {
        title: "Set up analytics tracking",
        status: "todo",
        boardId: acmeBoardLaunch.id,
        workspaceId: acme.id,
      },
      {
        title: "Coordinate press release",
        status: "todo",
        boardId: acmeBoardLaunch.id,
        workspaceId: acme.id,
        assigneeId: ana.id,
      },
      {
        title: "Renew office lease",
        status: "doing",
        boardId: acmeBoardOps.id,
        workspaceId: acme.id,
        assigneeId: beto.id,
      },
      {
        title: "Actualizar politica de gastos",
        status: "todo",
        boardId: acmeBoardOps.id,
        workspaceId: acme.id,
      },
      {
        title: "Onboard new vendor",
        status: "done",
        boardId: acmeBoardOps.id,
        workspaceId: acme.id,
        assigneeId: ana.id,
      },
      {
        title: "Define Q3 OKRs",
        status: "doing",
        boardId: globexBoardRoadmap.id,
        workspaceId: globex.id,
        assigneeId: carla.id,
      },
      {
        title: "Scope mobile app v2",
        status: "todo",
        boardId: globexBoardRoadmap.id,
        workspaceId: globex.id,
      },
      {
        title: "Presentar roadmap al equipo",
        status: "todo",
        boardId: globexBoardRoadmap.id,
        workspaceId: globex.id,
        assigneeId: carla.id,
      },
      {
        title: "Investigate refund complaints",
        status: "doing",
        boardId: globexBoardSupport.id,
        workspaceId: globex.id,
        assigneeId: carla.id,
      },
      {
        title: "Update help center articles",
        status: "done",
        boardId: globexBoardSupport.id,
        workspaceId: globex.id,
      },
      {
        title: "Responder tickets pendientes",
        status: "todo",
        boardId: globexBoardSupport.id,
        workspaceId: globex.id,
        assigneeId: carla.id,
      },
    ],
  });

  console.log("\nSeed complete.\n");
  console.log("Login credentials:");
  console.log(`  ${admin.email}  / ${ADMIN_PASSWORD}   (ADMIN — /admin console)`);
  console.log(`  ${ana.email}      / ${DEMO_PASSWORD}  (owner of Acme)`);
  console.log(`  ${beto.email}     / ${DEMO_PASSWORD}  (member of Acme)`);
  console.log(`  ${carla.email}    / ${DEMO_PASSWORD}  (owner of Globex)`);
  console.log("\nWorkspaces:");
  console.log(`  Acme   -> ${acme.id}`);
  console.log(`  Globex -> ${globex.id}`);
  console.log(
    "\nNobody (except the admin superuser) belongs to both workspaces."
  );
  console.log(
    "Multitenancy is now enforced: signing in as Ana and requesting Globex's"
  );
  console.log("boards returns 404, not Globex's data.\n");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
