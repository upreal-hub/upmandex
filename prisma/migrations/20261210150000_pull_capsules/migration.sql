CREATE TABLE "PullCapsuleBalance" (
  "personId" TEXT PRIMARY KEY REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "available" INTEGER NOT NULL DEFAULT 0 CHECK ("available" >= 0)
);

CREATE TABLE "PullCapsuleTransaction" (
  "key" TEXT PRIMARY KEY,
  "personId" TEXT NOT NULL REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "amount" INTEGER NOT NULL CHECK ("amount" <> 0),
  "source" TEXT NOT NULL CHECK ("source" IN ('first', 'daily', 'admin', 'breach', 'quest')),
  "eventId" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "actorId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX "PullCapsuleTransaction_personId_createdAt_idx" ON "PullCapsuleTransaction"("personId", "createdAt");

CREATE TABLE "PullCapsuleConfirmation" (
  "id" TEXT PRIMARY KEY,
  "consumedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
