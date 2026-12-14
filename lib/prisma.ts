import { PrismaClient } from "@/app/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { verifyAdminTestPreview } from "./admin-test-preview";

import {recordDbQuery,recordDbError} from "./database-health";
verifyAdminTestPreview(process.env);

const globalForPrisma =
  globalThis as unknown as {
    prisma: PrismaClient | undefined;
  };

function createClient(){
  const client = new PrismaClient({adapter:new PrismaPg({connectionString:process.env.DATABASE_URL!}),log:[{emit:"event",level:"query"},{emit:"event",level:"error"}]});
  client.$on("query",event=>recordDbQuery(event.duration)); client.$on("error",()=>recordDbError()); return client;
}
export const prisma =
  globalForPrisma.prisma ?? createClient();

if (
  process.env.NODE_ENV !==
  "production"
) {
  globalForPrisma.prisma =
    prisma;
}
