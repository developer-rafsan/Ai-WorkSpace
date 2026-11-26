-- Teams explicitly own the skills their agents may use for task routing.
ALTER TABLE "Team" ADD COLUMN "skills" JSONB NOT NULL DEFAULT '[]';
