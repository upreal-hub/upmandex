CREATE TABLE "QuestLevelRecord" (
  "personId" TEXT NOT NULL REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "levelKey" TEXT NOT NULL,
  "reachedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "claimedAt" TIMESTAMP(3),
  "capsules" INTEGER CHECK ("capsules" IN (1, 5, 10)),
  PRIMARY KEY ("personId", "levelKey"),
  CHECK (("claimedAt" IS NULL) = ("capsules" IS NULL))
);
