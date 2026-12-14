import "server-only";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { changeCatalog, publicCommands, type CommandSnapshot } from "./twitch-command-catalog";
let publicSnapshot:CommandSnapshot|undefined;

export async function readPublicCommandCatalog():Promise<CommandSnapshot>{
 const previous=publicSnapshot;
 const [row]=await prisma.$queryRaw<{revision:number;catalog:CommandSnapshot["catalog"]|null}[]>`
   SELECT revision,CASE WHEN revision=${previous?.revision??-1} THEN NULL ELSE catalog END AS catalog FROM "TwitchCommandCatalog" WHERE id='official'`;
 if(!row)throw new Error("Twitch command catalog has not been initialized.");
 if(row.catalog===null){if(previous?.revision!==row.revision)throw new Error("Invalid command snapshot");return previous;}
 publicSnapshot={revision:row.revision,catalog:publicCommands(row.catalog)};return publicSnapshot;
}

export async function readCommandCatalog(): Promise<CommandSnapshot> {
  const [row] = await prisma.$queryRaw<CommandSnapshot[]>`
    SELECT "revision", "catalog" FROM "TwitchCommandCatalog" WHERE "id" = 'official'
  `;
  if (!row) throw new Error("Twitch command catalog has not been initialized.");
  return row;
}

export async function saveCommandCatalog(revision: number, input: unknown): Promise<CommandSnapshot | null> {
  const current = await readCommandCatalog();
  if (current.revision !== revision) return null;
  const catalog = JSON.stringify(changeCatalog(current.catalog, input, randomUUID));
  const [row] = await prisma.$queryRaw<CommandSnapshot[]>`
    UPDATE "TwitchCommandCatalog" SET "revision" = "revision" + 1, "catalog" = ${catalog}::jsonb
    WHERE "id" = 'official' AND "revision" = ${revision}
    RETURNING "revision", "catalog"
  `;
  return row ?? null;
}
