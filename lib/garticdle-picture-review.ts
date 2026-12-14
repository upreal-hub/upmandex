import "server-only";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { saveOC } from "./garticdle-store";
import type { Crop } from "./garticdle-fields";

type Picture = NonNullable<Parameters<typeof saveOC>[2]>;

export async function saveOwnedPicture(id:string, owner:string, input:Parameters<typeof saveOC>[1], picture:Picture) {
  return prisma.$transaction(async tx=>{
    const [row]=await tx.$queryRaw<{active:boolean}[]>`
      UPDATE "GarticdleOC" SET name=${input.name}, creator=${input.creator}, clues=${JSON.stringify(input.clues)}::jsonb,
        crop=CASE WHEN active THEN crop ELSE ${JSON.stringify(input.crop)}::jsonb END,
        picture=CASE WHEN active THEN picture ELSE ${picture.bytes} END,
        "pictureType"=CASE WHEN active THEN "pictureType" ELSE ${picture.type} END
      WHERE id=${id} AND "submittedBy"=${owner} AND NOT deleted RETURNING active`;
    if(!row)return null;
    if(!row.active)return "saved";
    await tx.$executeRaw`
      INSERT INTO "GarticdlePictureReview" ("ocId",revision,picture,"pictureType",crop)
      VALUES (${id},${randomUUID()},${picture.bytes},${picture.type},${JSON.stringify(input.crop)}::jsonb)
      ON CONFLICT ("ocId") DO UPDATE SET revision=EXCLUDED.revision,picture=EXCLUDED.picture,
        "pictureType"=EXCLUDED."pictureType",crop=EXCLUDED.crop`;
    return "pending";
  });
}

export async function listPictureReviews() {
  return prisma.$queryRaw<{ocId:string;revision:string;crop:Crop}[]>`
    SELECT r."ocId",r.revision,r.crop FROM "GarticdlePictureReview" r
    JOIN "GarticdleOC" oc ON oc.id=r."ocId" WHERE NOT oc.deleted ORDER BY r."ocId"`;
}

export async function getPictureReview(id:string,revision:string) {
  const [row]=await prisma.$queryRaw<{picture:Uint8Array;pictureType:string}[]>`
    SELECT r.picture,r."pictureType" FROM "GarticdlePictureReview" r
    JOIN "GarticdleOC" oc ON oc.id=r."ocId"
    WHERE r."ocId"=${id} AND r.revision=${revision} AND NOT oc.deleted`;
  return row;
}

export async function resolvePictureReview(id:string,revision:string,approve:boolean) {
  return prisma.$transaction(async tx=>{
    const [oc]=await tx.$queryRaw<{id:string}[]>`SELECT id FROM "GarticdleOC" WHERE id=${id} AND NOT deleted FOR UPDATE`;
    if(!oc)return false;
    const [review]=await tx.$queryRaw<{picture:Uint8Array;pictureType:string;crop:Crop}[]>`
      DELETE FROM "GarticdlePictureReview" WHERE "ocId"=${id} AND revision=${revision} RETURNING picture,"pictureType",crop`;
    if(!review)return false;
    if(approve)await tx.$executeRaw`
      UPDATE "GarticdleOC" SET picture=${Buffer.from(review.picture)},"pictureType"=${review.pictureType},crop=${JSON.stringify(review.crop)}::jsonb WHERE id=${id}`;
    return true;
  });
}
