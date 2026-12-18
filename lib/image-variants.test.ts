import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { cachedImageVariant, imageVariant, optimizeImage } from "./image-variants";
import { upmanDisplayImage } from "./upman-display-image";
import { submissionMediaResponse } from "./submission-media-response";

test("variants preserve aspect, transparent pixels and original file; concurrent cache hits deduplicate",async()=>{
  const source=await sharp({create:{width:1500,height:1000,channels:4,background:"#00000000"}})
    .composite([{input:await sharp({create:{width:1000,height:700,channels:4,background:"#ff44aa"}}).png().toBuffer(),left:250,top:150}]).png().toBuffer();
  const original=Buffer.from(source);
  let loads=0;
  const load=async()=>{loads++;return optimizeImage({bytes:source,type:"image/png"},"thumb");};
  const [a,b]=await Promise.all([cachedImageVariant("fixture:1",load),cachedImageVariant("fixture:1",load)]);
  assert.equal(loads,1);assert.deepEqual(a,b);
  const meta=await sharp(a!.bytes).metadata();
  assert.equal(meta.width,512);assert.equal(meta.height,341);assert(meta.hasAlpha);
  assert.equal((await sharp(a!.bytes).ensureAlpha().raw().toBuffer())[3],0);
  assert.deepEqual(source,original);
  await cachedImageVariant("fixture:2",load);assert.equal(loads,2);
  assert.equal(imageVariant("100000"),null);
});
test("site-only variants use exact application URLs, without modifying originals or OBS query strings",()=>{
  assert.equal(upmanDisplayImage("/upmans/normalupman.png"),"/api/upman-art/normalupman.png?size=thumb");
  assert.equal(upmanDisplayImage("/api/submission-media/abc"),"/api/submission-media/abc?size=thumb");
  assert.equal(upmanDisplayImage("/api/submission-media/abc?stream=1"),"/api/submission-media/abc?stream=1");
  assert.equal(upmanDisplayImage("https://example.test/upmans/x.png"),"https://example.test/upmans/x.png");
  assert.equal(upmanDisplayImage("https://abc.public.blob.vercel-storage.com/upmans/x-1.png","portrait"),"/api/upman-art/blob?src=https%3A%2F%2Fabc.public.blob.vercel-storage.com%2Fupmans%2Fx-1.png&size=portrait");
});
test("submission variant cannot survive revocation, and stream contract stays original",async()=>{
  const source=await sharp({create:{width:1200,height:1200,channels:4,background:"#4266ff"}}).png().toBuffer();
  const access={admin:false,owner:false,approvedPublic:true,privateSite:false,member:false};let reads=0;
  const deps={load:async()=>({image:"https://fixture.private.blob.vercel-storage.com/upman-submissions/a.png",access}),
    readPrivate:async()=>{reads++;return {stream:new Response(new Uint8Array(source)).body!}},readLegacyPublic:async()=>new Response(null,{status:404})};
  const result=await submissionMediaResponse("fixture",deps,false,"thumb");
  assert.equal(result.status,200);assert.equal((await sharp(Buffer.from(await result.arrayBuffer())).metadata()).width,512);
  assert.equal(result.headers.get("cache-control"),"private, no-cache");
  assert.equal((await submissionMediaResponse("fixture",deps,false,"thumb",result.headers.get("etag"))).status,304);
  access.approvedPublic=false;
  assert.equal((await submissionMediaResponse("fixture",deps,false,"thumb")).status,404);assert.equal(reads,2);
  access.approvedPublic=true;access.privateSite=true;
  assert.equal((await submissionMediaResponse("fixture",deps,false,"thumb")).status,404);assert.equal(reads,2);
  const obs=await submissionMediaResponse("fixture",deps,true,"thumb");
  assert.deepEqual(Buffer.from(await obs.arrayBuffer()),source);
});
