CREATE TABLE "ManagerSettings" (
  "userId" TEXT NOT NULL,
  "provider" TEXT,
  "model" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ManagerSettings_pkey" PRIMARY KEY ("userId")
);

ALTER TABLE "ManagerSettings"
  ADD CONSTRAINT "ManagerSettings_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
