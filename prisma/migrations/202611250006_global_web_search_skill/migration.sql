-- Skills are workspace-wide and are no longer assigned to teams.
ALTER TABLE "Team" DROP COLUMN "skills";
