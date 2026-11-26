-- Remove the local project and runner registry. This intentionally discards
-- existing registered project/device records and project-linked run metadata.
DROP TABLE "Project";
DROP TABLE "Device";

ALTER TABLE "Agent" DROP COLUMN "projectIds";
ALTER TABLE "Task" DROP COLUMN "projectId";
ALTER TABLE "TaskRun" DROP COLUMN "deviceId";
ALTER TABLE "TaskRun" DROP COLUMN "baseCommit";
