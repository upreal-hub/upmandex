ALTER TABLE "GarticdleOC"
  ADD COLUMN "submittedBy" TEXT,
  ADD COLUMN "submittedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE INDEX "GarticdleOC_submittedBy_submittedAt_idx"
  ON "GarticdleOC" ("submittedBy", "submittedAt");

CREATE UNIQUE INDEX "GarticdleOC_unique_live_identity"
  ON "GarticdleOC" (lower(regexp_replace(btrim(name), '\s+', ' ', 'g')), lower(regexp_replace(btrim(creator), '\s+', ' ', 'g')))
  WHERE NOT deleted;
