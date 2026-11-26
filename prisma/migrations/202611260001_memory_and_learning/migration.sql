ALTER TABLE "WorkspaceSettings"
  ADD COLUMN "memoryLearningEnabled" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "ChatMessage"
  ADD COLUMN "taskId" TEXT;

CREATE TABLE "Memory" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "scope" TEXT NOT NULL,
  "sessionId" TEXT,
  "content" TEXT NOT NULL,
  "source" TEXT NOT NULL DEFAULT 'learned',
  "confidence" DOUBLE PRECISION NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Memory_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Memory_userId_scope_sessionId_createdAt_idx"
  ON "Memory"("userId", "scope", "sessionId", "createdAt");

ALTER TABLE "Memory"
  ADD CONSTRAINT "Memory_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Memory"
  ADD CONSTRAINT "Memory_sessionId_fkey"
  FOREIGN KEY ("sessionId") REFERENCES "ChatSession"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
