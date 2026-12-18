import { upmanDisplayImage } from "@/lib/upman-display-image";
import Image from "next/image";
import Link from "next/link";
import EditorialText from "@/components/EditorialText";
import { readPublicHomepage } from "@/lib/admin-v07-store";
import { parseAdminRecord } from "@/lib/admin-v07-config";

import { readPublicCatalogue } from "@/lib/public-catalog-cache";
import { getActiveTwitchStream } from "@/lib/twitch-live-stream";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function HomePage() {
  const [latest, {configuration,announcements}, stream] = await Promise.all([
    readPublicCatalogue().then(rows=>[...rows].sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt)||a.slug.localeCompare(b.slug)).slice(0,3)),

    readPublicHomepage(),
    getActiveTwitchStream(),
  ]);
  const record = configuration.find(row=>row.scope==="homepage");
  const editorial = parseAdminRecord("homepage",record?.data);
  const settings = parseAdminRecord("settings",configuration.find(row=>row.scope==="settings")?.data);
  const live = stream.status === "active";
  return <div className="v30-reference v30-home-shell" data-screen="home"><main><div className="sky-journey home-v6">
    <header className="home-emblem"><div className="anniversary-title">
      <i className="sky-cloud sky-cloud-one" aria-hidden="true"/><i className="sky-cloud sky-cloud-two" aria-hidden="true"/><i className="sky-cloud sky-cloud-three" aria-hidden="true"/>
      <span className="sky-sparkle sky-sparkle-one" aria-hidden="true">✦</span>
      <div className="hero-copy"><h1 id="home-title" className="hero-wordmark">{settings?String(settings.siteTitle):"UPMANDEX"}</h1></div>
      <div className="hero-orbit" aria-hidden="true"><Image src="/v30/two_month_cloud.webp" className="hero-orbit-cloud" alt="" width={42} height={42}/><i>✧</i><b>✦</b></div>
    </div><p className="sky-plaque">What’s new in the sky?</p></header>
    <section className="stream-scene home-stream-v6" data-stream={live?"live":"offline"}>
      <div className="stream-scene-copy"><span className={`pill status ${live?"live":""}`}>{live?"Live now":stream.status==="offline"?"Offline":"Status unavailable"}</span><h2>See you in the clouds</h2>
        <p>{live?"Upreal is live. Come hang out with us!":"Follow Upreal on Twitch to catch the next stream."}</p>
        <a className="button ann-action anniversary-action" href="https://www.twitch.tv/upreal_">▣ Watch on Twitch</a>
      </div><Image className="home-twitch-logo" src="/v30/upreal-logo.webp" alt="Upreal" width={220} height={220}/><Image className="sky-art stream-cloud" src="/v30/cloud4.webp" alt="" width={320} height={320}/>
    </section>
    {editorial?.visible&&<section className="letter-section"><article className="upreal-letter"><div className="letter-meta"><span>From Upreal</span>{record&&<time dateTime={new Date(record.updatedAt).toISOString()}>{new Date(record.updatedAt).toLocaleDateString("en-GB",{dateStyle:"long",timeZone:"Europe/Paris"})}</time>}</div><h2>{String(editorial.title)}</h2><div className="letter-prose"><EditorialText body={String(editorial.body)}/></div></article></section>}
    {announcements.map(({key,data})=><section key={key} className="letter-section"><article className="upreal-letter"><h2>{data.title}</h2><div className="letter-prose"><EditorialText body={data.body}/></div></article></section>)}
    {settings?.supportMessage&&<section className="letter-section"><article className="upreal-letter"><h2>Support</h2><div className="letter-prose"><EditorialText body={String(settings.supportMessage)}/></div></article></section>}
    <section className="sky-section today-new dex-catalogue"><div className="head"><h2>New in the UPMANDEX</h2><Link className="button ann-action anniversary-action" href="/upmans">Full Dex</Link></div>
      <div className="dex-gallery">{latest.map((u,i)=><Link href={`/upmans/${u.slug}`} className={`entry tier-${u.rarity.toLowerCase()}`} data-owned="guest" key={u.slug}><span className="artwork"><Image src={upmanDisplayImage(u.image)} alt="" width={512} height={512} priority={i===0}/></span><span className="info"><span className="rarity">{u.rarity}</span><strong className="dex-name">{u.name}</strong><span className="creator">Created by <strong>{u.creator}</strong></span></span></Link>)}</div>
    </section>
    <footer className="homepage-footer"><section className="footer-upreal"><Image className="footer-brand" src="/v30/upreal-logo.webp" alt="" width={76} height={76}/><div><h2>upreal_</h2><p>I stream Gartic Phone, make things with the community, and look after this little corner of Cloud World.</p></div>{!live&&<Image className="footer-sleep" src="/upmans/sleepupman.png" alt="" width={90} height={90}/>}</section>
      <nav aria-label="Find me"><h2>Find me</h2><a href="https://www.twitch.tv/upreal_">Twitch</a><Link href="/discord">Discord</Link><a href="https://garticverse.com/s/upreal_">Garticverse</a></nav>
      <nav aria-label="My World"><h2>My World</h2><Link href="/art">Art</Link><Link href="/projects">Projects</Link><Link href="/guides/worlds">Other Websites</Link></nav>
    </footer>
  </div></main></div>;
}

