import "server-only";
import sharp from "sharp";
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { type Entry, type Clues, type Crop } from "./garticdle-fields";
import { nextDailyAnswer } from "./garticdle";

const portraitTypes = new Set(["image/png","image/jpeg","image/webp"]);
export const maxPortraitBytes = 4 * 1024 * 1024;
type Image = { bytes: Buffer; type: string };
type OCInput = { name:string; creator:string; active:boolean; clues:Clues; crop:Crop };

export async function listOCs(owner?: string) {
  return prisma.$queryRaw<Entry[]>`
    SELECT id, name, creator, active, clues, crop, ("picture" IS NOT NULL) AS "hasPortrait", xmin::text AS rev
    FROM "GarticdleOC" WHERE NOT deleted AND (${owner ?? null}::text IS NULL OR "submittedBy"=${owner ?? null}) ORDER BY name, creator, id`;
}

export async function saveOC(id: string | null, input: OCInput, picture?: Image, owner?: string) {
  const clues = JSON.stringify(input.clues), crop = JSON.stringify(input.crop);
  if (!id) {
    const next = randomBytes(9).toString("base64url");
    return (await prisma.$executeRaw`INSERT INTO "GarticdleOC" (id,name,creator,active,clues,crop,picture,"pictureType")
      VALUES (${next},${input.name},${input.creator},${input.active},${clues}::jsonb,${crop}::jsonb,${picture?.bytes ?? null},${picture?.type ?? null})
      ON CONFLICT DO NOTHING`) === 1;
  }
  return (await prisma.$executeRaw`UPDATE "GarticdleOC" SET name=${input.name},creator=${input.creator},
    active=CASE WHEN ${owner ?? null}::text IS NULL THEN ${input.active} ELSE active END,
    clues=${clues}::jsonb,crop=${crop}::jsonb,picture=COALESCE(${picture?.bytes ?? null},picture),
    "pictureType"=COALESCE(${picture?.type ?? null},"pictureType") WHERE id=${id} AND NOT deleted
    AND (${owner ?? null}::text IS NULL OR "submittedBy"=${owner ?? null})`) === 1;
}

export async function submitOC(actor: string, input: OCInput, picture?: Image) {
  return prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${"garticdle:" + actor},0))`;
    const [row] = await tx.$queryRaw<{ count: number }[]>`
      SELECT count(*)::int AS count FROM "GarticdleOC"
      WHERE "submittedBy"=${actor} AND "submittedAt" > CURRENT_TIMESTAMP - INTERVAL '24 hours'`;
    if (row.count >= 5) return "limited";
    const id = randomBytes(9).toString("base64url");
    const count = await tx.$executeRaw`INSERT INTO "GarticdleOC" (id,name,creator,active,clues,crop,picture,"pictureType","submittedBy")
      VALUES (${id},${input.name},${input.creator},${input.active},${JSON.stringify(input.clues)}::jsonb,${JSON.stringify(input.crop)}::jsonb,
        ${picture?.bytes ?? null},${picture?.type ?? null},${actor}) ON CONFLICT DO NOTHING`;
    return count === 1 ? input.active ? "active" : "pending" : "duplicate";
  });
}
export async function removeOC(id: string, owner?: string) {
  return (await prisma.$executeRaw`UPDATE "GarticdleOC" SET active=false,deleted=true WHERE id=${id} AND NOT deleted
    AND (${owner ?? null}::text IS NULL OR "submittedBy"=${owner ?? null})`) === 1;
}

export async function getPicture(id: string, admin: boolean, owner?: string) {
  const [row] = await prisma.$queryRaw<{picture: Uint8Array; pictureType:string}[]>`
    SELECT picture,"pictureType" FROM "GarticdleOC" WHERE id=${id} AND picture IS NOT NULL AND
    NOT deleted AND (${admin} OR active OR "submittedBy"=${owner ?? null})`;
  return row && portraitTypes.has(row.pictureType) ? row : null;
}

// A small permission/version read precedes every public variant lookup.
export async function publicPictureVersion(id:string) {
  const [row]=await prisma.$queryRaw<{version:string;rev:string;pictureType:string}[]>`
    SELECT encode(sha256(picture),'hex') AS version,xmin::text AS rev,"pictureType" FROM "GarticdleOC"
    WHERE id=${id} AND active AND NOT deleted AND picture IS NOT NULL`;
  return row&&portraitTypes.has(row.pictureType)?row:null;
}
export async function getVersionedPublicPicture(id:string,version:string) {
  const [row]=await prisma.$queryRaw<{picture:Uint8Array;pictureType:string}[]>`
    SELECT picture,"pictureType" FROM "GarticdleOC" WHERE id=${id} AND active AND NOT deleted
    AND picture IS NOT NULL AND encode(sha256(picture),'hex')=${version}`;
  return row&&portraitTypes.has(row.pictureType)?row:null;
}

export async function getDaily(date: string, secret: string, practice: boolean) {
  const active = (await listOCs()).filter(oc => oc.active);
  if (practice) return { roster: active, answer: undefined };
  await prisma.$executeRaw`INSERT INTO "GarticdleClueSnapshot" (date,"ocId",entry)
    SELECT ${date}, entry->>'id', entry FROM jsonb_array_elements(${JSON.stringify(active)}::jsonb) AS source(entry)
    ON CONFLICT (date,"ocId") DO NOTHING`;
  const savedEntries = await prisma.$queryRaw<{entry:Entry[]}[]>`
    SELECT jsonb_agg(entry) AS entry FROM "GarticdleClueSnapshot" WHERE date=${date}`;
  const snapshots = new Map((savedEntries[0]?.entry ?? []).map(oc => [oc.id, oc]));
  const roster = active.map(oc => {
    const saved = snapshots.get(oc.id);
    return saved ? {...oc, creator:saved.creator, clues:saved.clues} : oc;
  });
  const [existing] = await prisma.$queryRaw<{roster:Entry[]}[]>`SELECT roster FROM "GarticdleDay" WHERE date=${date}`;
  if (existing) {
    const target = existing.roster[0];
    return { roster, answer: roster.some(oc => oc.id === target?.id) ? target : null };
  }
  if (!roster.length) return { roster, answer: undefined };
  const history = await prisma.$queryRaw<{id:string}[]>`
    SELECT roster->0->>'id' AS id FROM "GarticdleDay" WHERE date<${date} ORDER BY date DESC LIMIT 1000`;
  const target = nextDailyAnswer(date, secret, roster, history.map(row => row.id));
  if (!target) return { roster, answer: undefined };
  await prisma.$executeRaw`INSERT INTO "GarticdleDay" (date,roster) VALUES (${date},${JSON.stringify([target])}::jsonb) ON CONFLICT (date) DO NOTHING`;
  const [saved] = await prisma.$queryRaw<{roster:Entry[]}[]>`SELECT roster FROM "GarticdleDay" WHERE date=${date}`;
  return { roster, answer: roster.some(oc => oc.id === saved.roster[0]?.id) ? saved.roster[0] : null };
}

export async function parsePicture(file: FormDataEntryValue | null): Promise<Image | undefined> {
  if (!(file instanceof File) || !file.size) return;
  if (file.size > maxPortraitBytes || !portraitTypes.has(file.type)) throw new Error("Choose a PNG, JPEG or WebP under 4 MB.");
  const bytes = Buffer.from(await file.arrayBuffer());
  const png = bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  const jpeg = bytes[0]===255 && bytes[1]===216 && bytes[2]===255;
  const webp = bytes.toString("ascii",0,4)==="RIFF" && bytes.toString("ascii",8,12)==="WEBP";
  if (!(file.type==="image/png" && png || file.type==="image/jpeg" && jpeg || file.type==="image/webp" && webp)) {
    throw new Error("The file contents do not match its format.");
  }
  try { await sharp(bytes,{limitInputPixels:20_000_000}).stats(); } catch { throw new Error("Choose a readable image under 20 megapixels."); }
  return { bytes, type:file.type };
}
