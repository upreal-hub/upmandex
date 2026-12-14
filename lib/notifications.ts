import "server-only";
import { prisma } from "@/lib/prisma";

export type NotificationItem = { id: string; kind: string; at: Date; quantity: number | null; unread: boolean };

export async function notificationFeed(personId: string, userId: string) {
  return prisma.$queryRaw<NotificationItem[]>`
    WITH events AS (
      (SELECT 'level:'||"levelKey" id, 'quest' kind, "reachedAt" at, NULL::int quantity
        FROM "QuestLevelRecord" WHERE "personId"=${personId} AND "claimedAt" IS NULL ORDER BY "reachedAt" DESC LIMIT 25)
      UNION ALL
      (SELECT 'award:'||id, 'achievement', "unlockedAt", NULL::int
        FROM "PersonAchievement" WHERE "personId"=${personId} ORDER BY "unlockedAt" DESC LIMIT 25)
      UNION ALL
      (SELECT 'submission:'||id||':'||status::text, 'creation', "reviewedAt", NULL::int
        FROM "UpmanSubmission" WHERE "userId"=${userId} AND "reviewedAt" IS NOT NULL AND status IN ('APPROVED','REJECTED')
        ORDER BY "reviewedAt" DESC LIMIT 25)
      UNION ALL
      (SELECT 'capsules:'||source||':'||"eventId",
          CASE source WHEN 'quest' THEN 'cosmetic' WHEN 'daily' THEN 'community' WHEN 'breach' THEN 'breach' ELSE 'capsules' END,
          max("createdAt"), sum(amount)::int
        FROM "PullCapsuleTransaction" WHERE "personId"=${personId} AND "createdAt">CURRENT_TIMESTAMP-interval '30 days'
        GROUP BY source,"eventId" ORDER BY max("createdAt") DESC LIMIT 25)
    )
    SELECT e.id,e.kind,e.at,e.quantity,r."readAt" IS NULL unread FROM events e
    LEFT JOIN "PersonNotificationRead" r ON r."personId"=${personId} AND r."eventId"=e.id
    WHERE e.at > CURRENT_TIMESTAMP-interval '30 days'
    ORDER BY e.at DESC,e.id LIMIT 30
  `;
}

export async function markNotificationsRead(personId: string, userId: string, selection: string[] | "all") {
  const feed=await notificationFeed(personId,userId);
  const ids=feed.filter(item=>item.unread&&(selection==="all"||selection.includes(item.id))).map(item=>item.id);
  if(ids.length)await prisma.personNotificationRead.createMany({
    data:ids.map(eventId=>({personId,eventId})),skipDuplicates:true,
  });
  return feed.map(item=>ids.includes(item.id)?{...item,unread:false}:item);
}
