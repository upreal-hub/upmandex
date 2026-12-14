import "server-only";
import { prisma } from "@/lib/prisma";

export type PublicCatalogueRow={id:string;slug:string;name:string;image:string;rarity:string;creator:string;isPullable:boolean;createdAt:string;sourceSubmission:{id:string;status:string}|null};
let last:{digest:string;rows:PublicCatalogueRow[]}|undefined;

/** Every read validates a fresh, atomic projection in PostgreSQL. A warm hit
 * returns only its SHA-256 fingerprint, not stale data on a DB outage. No
 * identities, possessions, permissions or protected images are cached. */
export async function readPublicCatalogue(){
  const snapshot=last;
  const [result]=await prisma.$queryRaw<{digest:string;rows:PublicCatalogueRow[]|null}[]>`
    WITH payload AS (
      SELECT coalesce(jsonb_agg(jsonb_build_object('id',u.id,'slug',u.slug,'name',u.name,'image',u.image,'rarity',u.rarity,
        'creator',u.creator,'isPullable',u."isPullable",'createdAt',u."createdAt",'sourceSubmission',
        CASE WHEN s.id IS NOT NULL THEN jsonb_build_object('id',s.id,'status',s.status) ELSE NULL END) ORDER BY u.name,u.slug),'[]'::jsonb) rows
      FROM "Upman" u LEFT JOIN "UpmanSubmission" s ON s."approvedUpmanId"=u.id
      WHERE u."dexVisibility"='PUBLIC' AND u.rarity<>'Secret' AND (s.id IS NULL OR s.status='APPROVED')
        AND NOT EXISTS (SELECT 1 FROM "Upman" p WHERE lower(p.image)=lower(u.image) AND (p."dexVisibility"<>'PUBLIC' OR p.rarity='Secret'))
    ), verified AS (SELECT rows,encode(sha256(convert_to(rows::text,'UTF8')),'hex') digest FROM payload)
    SELECT digest,CASE WHEN digest=${snapshot?.digest??""} THEN NULL ELSE rows END AS rows FROM verified`;
  if(!result)throw new Error("Public catalogue unavailable");
  if(result.rows===null){if(!snapshot||snapshot.digest!==result.digest)throw new Error("Invalid catalogue snapshot");return snapshot.rows;}
  last={digest:result.digest,rows:result.rows};return result.rows;
}
