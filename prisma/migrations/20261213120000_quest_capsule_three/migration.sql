-- Widen the existing value check only; retain the claim-state check and all rows.
ALTER TABLE "QuestLevelRecord" DROP CONSTRAINT "QuestLevelRecord_capsules_check";
ALTER TABLE "QuestLevelRecord" ADD CONSTRAINT "QuestLevelRecord_capsules_check" CHECK ("capsules" IN (1, 3, 5, 10));
