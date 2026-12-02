CREATE TABLE "GarticdleOC" (
  "id" TEXT PRIMARY KEY,
  "name" TEXT NOT NULL,
  "creator" TEXT NOT NULL,
  "active" BOOLEAN NOT NULL DEFAULT false,
  "deleted" BOOLEAN NOT NULL DEFAULT false,
  "clues" JSONB NOT NULL,
  "crop" JSONB NOT NULL,
  "picture" BYTEA,
  "pictureType" TEXT
);
CREATE TABLE "GarticdleDay" ("date" TEXT PRIMARY KEY, "roster" JSONB NOT NULL);
