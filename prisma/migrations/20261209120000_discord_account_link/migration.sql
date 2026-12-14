ALTER TABLE "User"
  ADD COLUMN "discordUserId" TEXT,
  ADD COLUMN "discordLinkState" TEXT,
  ADD COLUMN "discordLinkExpiresAt" TIMESTAMP(3);

CREATE UNIQUE INDEX "User_discordUserId_key" ON "User"("discordUserId");
