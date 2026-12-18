import Image from "next/image";
import Link from "next/link";
import {auth} from "@/auth";
import {prisma} from "@/lib/prisma";
import {getActiveTwitchStream} from "@/lib/twitch-live-stream";
import {breachBadgeStatus} from "@/lib/cloud-breach";
import {readPublicCommandCatalog} from "@/lib/twitch-command-store";
import {publicCommands} from "@/lib/twitch-command-catalog";

import StreamCommands from "./StreamCommands";

export default async function StreamPage() {
  const id=(await auth())?.user?.personId;
  const [stream,breach,commands,balance]=await Promise.all([
    getActiveTwitchStream(),breachBadgeStatus(),readPublicCommandCatalog().catch(()=>null),
    id?prisma.pullCapsuleBalance.findUnique({where:{personId:id},select:{available:true}}):null,

  ]);
  const live=stream.status==="active",open=breach==="open";
  return <div className="v30-reference v30-stream-shell"><main><div className="stream-v25">
    <div className="stream-intro-grid"><header className="stream-status-panel"><Image className="sky-art stream-corner-cloud" src="/v30/cloud4.webp" width={180} height={180} alt=""/><Image className="stream-brand-art" src="/v30/upreal-logo.webp" width={114} height={114} alt="Upreal logo"/>
      <div><p className="stream-kicker">Upreal_ · Twitch</p><h1>See you in the clouds!</h1><span className="stream-status-badge" data-live={live}>{live?"Live":stream.status==="offline"?"Offline":"Status unavailable"}</span><p>{live?"Stream title and category are available on Twitch.":"Check Twitch for the current channel status."}</p><div className="stream-actions"><a href="https://www.twitch.tv/upreal_" className="button wardrobe-action">Watch on Twitch</a><Link href="/discord" className="button wardrobe-secondary">Join Discord</Link></div></div></header>
      <section className="stream-breach-panel" data-open={open}><div className="breach-rift stream-rift" aria-hidden="true"><i className="rift-cut"/><i className="rift-energy"/><i className="rift-dust">✦ · ✧ · ✦</i><i className="rift-stars">✦ · ✧</i></div><div><p className="stream-kicker">Portal · {open?"Open":breach==="closed"?"Closed":"Unavailable"}</p><h2>Cloud Breach</h2><p>{open?"Open Pull Capsules inside the portal.":"The portal opens during streams."} Unused Pull Capsules stay with you.</p>{id?<p className="stream-pack-count"><strong>{balance?.available??0}</strong> Pull Capsules available</p>:<p>Sign in to see your reserve.</p>}<Link href="/cloud-breach" className="button wardrobe-action">Enter Cloud Breach</Link></div></section>
    </div>
    <StreamCommands catalog={commands?publicCommands(commands.catalog):null}/>
    <section className="stream-panel stream-guide"><h2>How to Interact</h2><ol>
      <li><strong>Join on Twitch</strong><p>Open the stream and find Channel Points below chat.</p><a className="stream-tab" href="https://www.twitch.tv/upreal_">Open Twitch</a></li>
      <li><strong>Collect Upmans</strong><p>Use the Uppy-Pull Twitch redeem when available. Pull Capsules are a separate balance used inside Cloud Breach.</p><Link className="stream-tab" href="/cloud-breach">Open Cloud Breach</Link></li>
      <li><strong>Make it yours</strong><p>Customize your profile, or copy a command from the guide and paste it into Twitch chat.</p><Link className="stream-tab" href="/profile?view=customize">Customize Profile</Link></li>
    </ol></section>
    <div className="stream-bottom-grid"><section className="stream-panel"><h2>Schedule &amp; Events</h2><p className="stream-empty">Check Twitch and Discord for upcoming events.</p></section><section className="stream-panel stream-community-panel"><h2>Community</h2><p>Find stream updates on Twitch and join the Cloud World community on Discord.</p><div className="stream-actions"><a className="button wardrobe-secondary" href="https://www.twitch.tv/upreal_">Twitch</a><Link className="button wardrobe-action" href="/discord">Discord</Link></div></section></div>
  </div></main></div>;
}

