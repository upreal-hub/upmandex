CREATE TABLE "GarticdlePictureReview" (
  "ocId" TEXT PRIMARY KEY REFERENCES "GarticdleOC"("id") ON DELETE CASCADE,
  "revision" TEXT NOT NULL,
  "picture" BYTEA NOT NULL,
  "pictureType" TEXT NOT NULL,
  "crop" JSONB NOT NULL
);
