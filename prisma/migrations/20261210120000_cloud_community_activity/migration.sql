ALTER TABLE "User" ADD COLUMN "discordLinkedSince" TIMESTAMP(3), ADD COLUMN "discordLinkedPersonId" TEXT;
ALTER TABLE "Person" ADD COLUMN "firstDiscordLinkedAt" TIMESTAMP(3);

CREATE TABLE "CommunityActivityEvent" (
  "key" TEXT PRIMARY KEY,
  "personParticipationKey" TEXT UNIQUE,
  "personId" TEXT NOT NULL REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "kind" TEXT NOT NULL CHECK ("kind" IN ('chat', 'voice', 'announcement', 'event')),
  "day" TEXT NOT NULL,
  "startedAt" TIMESTAMP(3) NOT NULL,
  "endedAt" TIMESTAMP(3) NOT NULL,
  "amount" INTEGER NOT NULL CHECK ("amount" > 0)
);

CREATE INDEX "CommunityActivityEvent_personId_day_kind_idx" ON "CommunityActivityEvent"("personId", "day", "kind");

-- Existing verified links have no recorded start date. Begin counting at rollout.
UPDATE "User" u SET "discordLinkedSince" = CURRENT_TIMESTAMP, "discordLinkedPersonId" = p.id
FROM "Person" p WHERE p."userId" = u.id AND u."discordUserId" IS NOT NULL;
UPDATE "Person" p SET "firstDiscordLinkedAt" = CURRENT_TIMESTAMP
FROM "User" u WHERE p."userId" = u.id AND u."discordUserId" IS NOT NULL;
