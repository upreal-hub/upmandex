import {auth} from "@/auth";
import {prisma} from "@/lib/prisma";
import {readAppearance,updateAppearance} from "@/lib/person-appearance";
const reply=(data:object,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
async function owner(id:string) {
 const stable=(await auth())?.user?.twitchUserId;
 if(!stable)return null;
 return prisma.user.findFirst({where:{twitchUserId:stable,person:{id}},select:{id:true}});
}
export async function GET(_:Request,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 try{if(!await owner(id))return reply({error:"Authentication required."},403);return reply(await readAppearance(id));}
 catch{return reply({error:"Appearance settings unavailable."},503);}
}
export async function PATCH(request:Request,{params}:{params:Promise<{id:string}>}){
 if(request.headers.get("origin")!==new URL(request.url).origin)return reply({error:"Invalid origin."},403);
 const {id}=await params;
 try{const viewer=await owner(id);if(!viewer)return reply({error:"Authentication required."},403);
  const input=await request.json().catch(()=>null);
  return reply({prefs:await updateAppearance(id,viewer.id,input)});
 }catch(error){const text=error instanceof Error?error.message:"";
  const permitted=["Invalid appearance settings.","You can only customize your own profile.","Choose a public Upman created by or associated with your profile.","Claim this quest reward before equipping it."];
  return permitted.includes(text)?reply({error:text},400):reply({error:"Unable to save appearance settings."},503);}
}
