import { prisma } from "@/lib/prisma";
import { isPrivateSiteMember } from "@/lib/private-site-access";
import { spriteAccess } from "./upman-art-policy";

export async function mayReadProtectedArt(image: string, restricted: boolean, id?: string) {
  if(!id)return false;
  const member=isPrivateSiteMember(id);
  if(restricted&&!member)return false;
  const account=await prisma.user.findUnique({where:{twitchUserId:id},select:{id:true,role:true}});
  if(!account)return false;
  const admin=account.role==="ADMIN";
  const owns=!admin&&!!await prisma.inventory.findFirst({
    where:{userId:account.id,upman:{image}},select:{id:true},
  });
  return spriteAccess({privateSite:restricted,member,protectedArt:true,admin,owns});
}
