import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { managedArtFile } from "@/lib/upman-art-policy";
import { cropUpmanArtwork } from "@/lib/admin-upman-crop";
import { requireAdmin } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";
import { createActivityLogData } from "@/lib/activity";

const reply=(body:object,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
const sign=(token:string)=>createHmac("sha256",process.env.AUTH_SECRET!).update("admin-art-v07:"+token).digest();

// Only the original of an existing Upman may be retrieved, by an ADMIN.
export async function GET(request:Request) {
  try {
    const auth=await requireAdmin();
    if(!auth.ok)return auth.response;
    const slug=new URL(request.url).searchParams.get("slug");
    if(!slug||!/^[a-z0-9_-]{1,100}$/.test(slug))return reply({error:"Choose an Upman."},400);
    const upman=await prisma.upman.findUnique({where:{slug},select:{image:true}});
    if(!upman)return reply({error:"Upman unavailable."},404);
    const revision=/^\/api\/upman-art\/revision-([a-f0-9]{64})$/.exec(upman.image);
    const local=/^\/upmans\/([a-zA-Z0-9_-]+\.(?:png|jpe?g|webp))$/.exec(upman.image);
    let bytes:Uint8Array|undefined;
    if(revision)bytes=(await prisma.adminUpmanArtwork.findUnique({where:{id:revision[1]},select:{original:true}}))?.original;
    else if(upman.image==="/api/upman-art/"+managedArtFile)bytes=await readFile(path.join(process.cwd(),"private","upman-art",managedArtFile));
    else if(local)bytes=await readFile(path.join(process.cwd(),"public","upmans",local[1]));
    if(!bytes||bytes.length>2_500_000)return reply({error:"Original unavailable here. Upload its source file instead."},404);
    return new Response(new Uint8Array(bytes),{headers:{"Content-Type":"application/octet-stream","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
  } catch {return reply({error:"Original unavailable here. Upload its source file instead."},404);}
}

export async function POST(request:Request) {
  if(request.headers.get("origin")!==new URL(request.url).origin)return reply({error:"Invalid origin."},403);
  try{
    const auth=await requireAdmin();
    if(!auth.ok)return auth.response;
    const form=await request.formData();
    const slug=form.get("slug");
    const file=form.get("image");
    if(typeof slug!=="string"||!/^[a-z0-9_-]{1,100}$/.test(slug)||!(file instanceof File)||
      file.size===0||file.size>2_500_000)return reply({error:"Choose an Upman and a PNG, JPEG or WebP under 2.5 MB."},400);
    const number=(field:string,min:number,max:number,fallback:number)=>{
      const raw=form.get(field);
      const value=raw===null?fallback:Number(raw);
      if(!Number.isInteger(value)||value<min||value>max)throw new RangeError();
      return value;
    };
    const x=number("x",0,100,50),y=number("y",0,100,50),zoom=number("zoom",25,300,100);
    const trim=form.get("trim")==="true";
    const original=Buffer.from(await file.arrayBuffer());
    const rendered=await cropUpmanArtwork(original,x,y,zoom,trim);
    const upman=await prisma.upman.findUnique({where:{slug},select:{id:true,slug:true,name:true,image:true}});
    if(!upman)return reply({error:"Upman unavailable."},404);
    const fingerprint=createHash("sha256").update(original).update(JSON.stringify([x,y,zoom,trim])).digest("hex");
    const confirmation=form.get("confirmation");
    if(typeof confirmation!=="string"){
      const data=Buffer.from(JSON.stringify({user:auth.user.id,upman:upman.id,previous:upman.image,fingerprint,expires:Date.now()+120000})).toString("base64url");
      return reply({confirmation:data+"."+sign(data).toString("base64url"),preview:"data:image/png;base64,"+rendered.toString("base64")});
    }
    const [data,signature,...extra]=confirmation.split(".");
    if(!data||!signature||extra.length||confirmation.length>4000)return reply({error:"Invalid confirmation."},400);
    const supplied=Buffer.from(signature,"base64url"), expected=sign(data);
    if(supplied.length!==expected.length||!timingSafeEqual(supplied,expected))return reply({error:"Invalid confirmation."},400);
    const plan=JSON.parse(Buffer.from(data,"base64url").toString("utf8"));
    if(plan.user!==auth.user.id||plan.upman!==upman.id||plan.expires<=Date.now()||plan.fingerprint!==fingerprint)
      return reply({error:"Illustration or crop changed, or confirmation expired."},409);
    const id=createHash("sha256").update(data).digest("hex");
    const image="/api/upman-art/revision-"+id;
    const recorded=await prisma.$transaction(async tx=>{
      const actor=await tx.user.findUnique({where:{id:auth.user.id},select:{role:true}});
      if(actor?.role!=="ADMIN")return false;
      if(upman.image===image)return true;
      if(upman.image!==plan.previous)return false;
      const updated=await tx.upman.updateMany({where:{id:upman.id,image:plan.previous},data:{image}});
      if(!updated.count)return false;
      await tx.adminUpmanArtwork.create({data:{id,original:new Uint8Array(original),rendered:new Uint8Array(rendered)}});
      await tx.activityLog.create({data:createActivityLogData({action:"UPMAN_UPDATED",context:{origin:"ADMIN",actor:auth.user},upman})});
      return true;
    });
    return recorded?reply({image}):reply({error:"The current illustration changed. Preview the replacement again."},409);
  }catch(error){
    if(error instanceof RangeError)return reply({error:"Invalid position or zoom."},400);
    return reply({error:"The illustration could not be processed."},422);
  }
}
