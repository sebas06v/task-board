/*
  Adds the tenant discriminator `workspaceId` to Task.

  The column is NOT NULL, so existing rows are backfilled during the table
  rebuild below: each task's workspace is copied from its board
  (Task.boardId -> Board.workspaceId). This is safe because a task's workspace
  is, by definition, its board's workspace.
*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Task" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'todo',
    "boardId" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "assigneeId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Task_boardId_fkey" FOREIGN KEY ("boardId") REFERENCES "Board" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Task_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Task_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Task" ("assigneeId", "boardId", "createdAt", "id", "status", "title", "updatedAt", "workspaceId")
SELECT "Task"."assigneeId", "Task"."boardId", "Task"."createdAt", "Task"."id", "Task"."status", "Task"."title", "Task"."updatedAt", "Board"."workspaceId"
FROM "Task"
JOIN "Board" ON "Board"."id" = "Task"."boardId";
DROP TABLE "Task";
ALTER TABLE "new_Task" RENAME TO "Task";
CREATE INDEX "Task_workspaceId_idx" ON "Task"("workspaceId");
CREATE INDEX "Task_boardId_idx" ON "Task"("boardId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
