CREATE TABLE "GarticdleClueSnapshot" (
  "date" TEXT NOT NULL,
  "ocId" TEXT NOT NULL,
  "entry" JSONB NOT NULL,
  PRIMARY KEY ("date", "ocId")
);

CREATE TABLE "GarticdlePixelDay" (
  "date" TEXT PRIMARY KEY,
  "entry" JSONB NOT NULL,
  "picture" BYTEA NOT NULL,
  "pictureType" TEXT NOT NULL
);

CREATE TABLE "GarticdleRun" (
  "date" TEXT NOT NULL,
  "mode" TEXT NOT NULL CHECK ("mode" IN ('classic', 'pixel')),
  "player" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "avatar" TEXT,
  "ranked" BOOLEAN NOT NULL DEFAULT true,
  "guesses" JSONB NOT NULL DEFAULT '[]',
  "startedAt" TIMESTAMPTZ,
  "wonAt" TIMESTAMPTZ,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "elapsedMs" INTEGER,
  PRIMARY KEY ("date", "mode", "player")
);
CREATE INDEX "GarticdleRun_board_idx"
  ON "GarticdleRun" ("date", "mode", "ranked", "attempts", "elapsedMs", "wonAt", "player");
