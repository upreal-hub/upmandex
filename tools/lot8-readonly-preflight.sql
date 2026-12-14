-- Do NOT run on the real database before the owner's explicit read-only approval
-- and independent verification of the Vercel Production -> Neon endpoint/database.
-- No connection string, user identifier, profile content or secret is selected.
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '30s';
SET LOCAL lock_timeout = '3s';

SELECT status, version FROM "SitePublication" WHERE id='anniversary';
SELECT migration_name, checksum, finished_at IS NOT NULL AS finished,
       rolled_back_at IS NOT NULL AS rolled_back
FROM "_prisma_migrations" ORDER BY started_at, migration_name;

SELECT jsonb_build_object(
 'users',(SELECT count(*) FROM "User"),
 'persons',(SELECT count(*) FROM "Person"),
 'upmans',(SELECT count(*) FROM "Upman"),
 'inventory',(SELECT count(*) FROM "Inventory"),
 'pullHistory',(SELECT count(*) FROM "PullEvent"),
 'achievements',(SELECT count(*) FROM "PersonAchievement"),
 'artworks',(SELECT count(*) FROM "PersonArtwork"),
 'creations',(SELECT count(*) FROM "Upman" WHERE "creatorPersonId" IS NOT NULL),
 'represented',(SELECT count(*) FROM "Upman" WHERE "representedPersonId" IS NOT NULL),
 'firstOwners',(SELECT count(*) FROM "Upman" WHERE "firstOwner" IS NOT NULL),
 'cosmetics',(SELECT count(*) FROM "ProfileCosmeticAsset"),
 'equipped',(SELECT count(*) FROM "Person" WHERE
   "equippedTitleAchievementKey" IS NOT NULL OR "equippedBackgroundAchievementKey" IS NOT NULL OR
   "equippedBannerAchievementKey" IS NOT NULL OR "equippedAccentAchievementKey" IS NOT NULL OR
   "equippedCustomBackgroundId" IS NOT NULL OR "equippedCustomBannerId" IS NOT NULL),
 'submissions',(SELECT count(*) FROM "UpmanSubmission"),
 'ocs',(SELECT count(*) FROM "GarticdleOC"),
 'dailyRuns',(SELECT count(*) FROM "GarticdleRun")
) AS counts;

SELECT jsonb_build_object(
 'duplicateTwitchIds',(SELECT count(*) FROM (SELECT "twitchUserId" FROM "User" WHERE "twitchUserId" IS NOT NULL GROUP BY "twitchUserId" HAVING count(*)>1) q),
 'duplicatePersonLinks',(SELECT count(*) FROM (SELECT "userId" FROM "Person" WHERE "userId" IS NOT NULL GROUP BY "userId" HAVING count(*)>1) q),
 'twitchWithoutPerson',(SELECT count(*) FROM "User" u WHERE u."twitchUserId" IS NOT NULL AND NOT EXISTS(SELECT 1 FROM "Person" p WHERE p."userId"=u.id)),
 'historicalUnlinkedPersons',(SELECT count(*) FROM "Person" WHERE "userId" IS NULL),
 'orphanInventory',(SELECT count(*) FROM "Inventory" i LEFT JOIN "User" u ON u.id=i."userId" LEFT JOIN "Upman" a ON a.id=i."upmanId" WHERE u.id IS NULL OR a.id IS NULL),
 'duplicateInventory',(SELECT count(*) FROM (SELECT "userId","upmanId" FROM "Inventory" GROUP BY "userId","upmanId" HAVING count(*)>1) q),
 'orphanAchievements',(SELECT count(*) FROM "PersonAchievement" a LEFT JOIN "Person" p ON p.id=a."personId" WHERE p.id IS NULL),
 'adminWithVerifiedPerson',(SELECT count(*) FROM "User" u JOIN "Person" p ON p."userId"=u.id WHERE u.role='ADMIN' AND u."twitchUserId" IS NOT NULL)
) AS integrity;

-- Determine which new tables exist without assuming migrations are applied.
SELECT table_name FROM information_schema.tables
WHERE table_schema='public' AND table_name IN
 ('CommunityActivityEvent','PullCapsuleBalance','PullCapsuleTransaction',
  'PullCapsuleConfirmation','QuestLevelRecord','AdminRecord','AdminOperation',
  'AdminUpmanArtwork','PersonNotificationRead','PersonAppearance','GarticdlePictureReview')
ORDER BY table_name;
ROLLBACK;
