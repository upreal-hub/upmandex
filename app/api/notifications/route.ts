import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { markNotificationsRead, notificationFeed } from "@/lib/notifications";

function response(data:object,status=200) {
  return Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
}
async function owner(){
  const session=(await auth())?.user;
  if(!session?.twitchUserId||!session.personId)return null;
  const user=await prisma.user.findUnique({where:{twitchUserId:session.twitchUserId},
    select:{id:true,person:{select:{id:true}}}});
  return user?.person?.id===session.personId?{personId:session.personId,userId:user.id}:null;
}
export async function GET(){
  try{
    const profile=await owner();
    return profile?response({items:await notificationFeed(profile.personId,profile.userId)}):response({error:"Sign in with Twitch."},401);
  }catch{return response({error:"Notifications unavailable."},503);}
}
export async function POST(request:Request){
  if(request.headers.get("origin")!==new URL(request.url).origin)return response({error:"Invalid origin."},403);
  try{
    const profile=await owner();
    if(!profile)return response({error:"Sign in with Twitch."},401);
    const input=await request.json().catch(()=>null);
    const ids=input?.ids;
    if(ids!=="all"&&(!Array.isArray(ids)||ids.length===0||ids.length>30||ids.some(id=>typeof id!=="string"||id.length>260)))
      return response({error:"Invalid selection."},400);
    return response({items:await markNotificationsRead(profile.personId,profile.userId,ids)});
  }catch{return response({error:"Notifications unavailable."},503);}
}
