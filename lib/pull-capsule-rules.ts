import "server-only";
import type { Prisma } from "@/app/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { parseAdminRecord } from "@/lib/admin-v07-config";

function integer(name: string, fallback: number, max: number) {
  const raw = process.env[name];
  if (raw === undefined) return fallback;
  const number = Number(raw);
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(number) || number < 1 || number > max) {
    throw new Error("Invalid capsule configuration");
  }
  return number;
}

export function capsuleRules() {
  return {
    chatMessages: integer("CAPSULE_CHAT_MESSAGES", 10, 1000),
    chatSpanMs: integer("CAPSULE_CHAT_MINUTES", 15, 1439) * 60_000,
    voiceMs: integer("CAPSULE_VOICE_MINUTES", 15, 1439) * 60_000,
    firstEnabled: process.env.CAPSULE_FIRST_ENABLED === "1",
    firstAmount: integer("CAPSULE_FIRST_AMOUNT", 1, 1000),
    dailyAmount: integer("CAPSULE_DAILY_AMOUNT", 1, 1000),
    announcementRequiredWhenPublished: process.env.CAPSULE_SKIP_ANNOUNCEMENT !== "1",
    timeZone: process.env.CLOUD_UPMAN_ACTIVITY_TIMEZONE || "Europe/Paris",
  };
}

export async function configuredCapsuleRules(db: Pick<Prisma.TransactionClient,"adminRecord">=prisma) {
  const rules=capsuleRules();
  try {
    const rows=await db.adminRecord.findMany({where:{scope:{in:["discord","rewards"]},key:"default"},select:{scope:true,data:true}});
    for(const row of rows) {
      if(row.scope==="discord"){
        const config=parseAdminRecord("discord",row.data);
        if(!config)continue;
        rules.chatMessages=Number(config.chatMessages);
        rules.chatSpanMs=Number(config.chatMinutes)*60000;
        rules.voiceMs=Number(config.voiceMinutes)*60000;
        rules.announcementRequiredWhenPublished=Boolean(config.announcementRequired);
      }else{
        const config=parseAdminRecord("rewards",row.data);
        if(!config)continue;
        rules.firstEnabled=Boolean(config.firstEnabled);
        rules.firstAmount=Number(config.firstAmount);
        rules.dailyAmount=Number(config.dailyAmount);
      }
    }
  } catch(error) {
    if((error as {code?:string})?.code!=="P2021")throw error;
  }
  return rules;
}
