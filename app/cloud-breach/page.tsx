import { auth } from "@/auth";
import { breachStatus } from "@/lib/cloud-breach";
import { prisma } from "@/lib/prisma";
import BreachControls from "./BreachControls";

export default async function CloudBreachPage() {
  const twitchUserId = (await auth())?.user?.twitchUserId;
  const user = twitchUserId ? await prisma.user.findUnique({ where: { twitchUserId },
    select: { person: { select: { id:true,capsuleBalance: { select: { available: true } } } } } }) : null;

  return <div className="v30-reference"><main>

    {!user?.person ? <div className="breach-world" data-open="false"><header className="breach-heading"><h1>Cloud Breach</h1><p>Open your Pull Capsules and discover new Upmans while Upreal is live!</p></header><section className="breach-opening"><p>Sign in with Twitch to view your Pull Capsules.</p></section></div> :
      <BreachControls personId={user.person.id} initialStatus={await breachStatus()} initialBalance={user.person.capsuleBalance?.available ?? 0} />}
  </main></div>;
}

