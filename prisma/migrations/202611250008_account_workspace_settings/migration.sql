CREATE TABLE "WorkspaceSettings" (
  "userId" TEXT NOT NULL,
  "maxModelSteps" INTEGER NOT NULL DEFAULT 8,
  "maxRuntimeSeconds" INTEGER NOT NULL DEFAULT 600,
  "maxTokens" INTEGER NOT NULL DEFAULT 12000,
  "telegramBotTokenCiphertext" TEXT,
  "telegramSecretCiphertext" TEXT,
  "telegramAllowedChatId" TEXT,
  "telegramEnabled" BOOLEAN NOT NULL DEFAULT false,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "WorkspaceSettings_pkey" PRIMARY KEY ("userId")
);

ALTER TABLE "WorkspaceSettings"
  ADD CONSTRAINT "WorkspaceSettings_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
