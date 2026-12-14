CREATE TABLE "AdminRecord" (
  "scope" TEXT NOT NULL,
  "key" TEXT NOT NULL,
  "revision" INTEGER NOT NULL DEFAULT 1,
  "data" JSONB NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  PRIMARY KEY ("scope", "key")
);
CREATE TABLE "AdminOperation" (
  "id" TEXT PRIMARY KEY,
  "actorId" TEXT NOT NULL,
  "scope" TEXT NOT NULL,
  "details" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "AdminOperation_createdAt_idx" ON "AdminOperation"("createdAt");

CREATE TABLE "AdminUpmanArtwork" (
  "id" TEXT PRIMARY KEY,
  "original" BYTEA NOT NULL,
  "rendered" BYTEA NOT NULL
);
