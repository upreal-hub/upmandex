CREATE TABLE "PersonAppearance" (
  "personId" TEXT NOT NULL PRIMARY KEY REFERENCES "Person"("id") ON DELETE CASCADE,
  "representation" TEXT NOT NULL DEFAULT 'auto',
  "questBackground" TEXT,
  "questGlow" TEXT,
  "questTitle" TEXT,
  "chat" JSONB NOT NULL DEFAULT '{"size":100,"zoom":100,"x":50,"y":50}',
  "card" JSONB NOT NULL DEFAULT '{"size":100,"zoom":100,"x":50,"y":50}'
);
