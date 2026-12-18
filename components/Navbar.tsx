"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import LoginButton from "./LoginButton";
import ThemeToggle from "./ThemeToggle";
import styles from "./Navbar.module.css";

type MenuItem = { label: string; detail: string; icon: string; href?: string };
type Menu = { label: string; intro: string; icon: string; items: MenuItem[]; auth?: boolean };

const menus: Menu[] = [
  { label: "Upmandex", intro: "Meet the faces in the clouds.", icon: "☁", items: [
    { label: "Explore the Dex", detail: "Discover every public Upman", icon: "✦", href: "/upmans" },
    { label: "Discover UPMANDEX", detail: "Get to know the world and community", icon: "✧", href: "/guides/discover" },
    { label: "Twitch Commands", detail: "Stream interactions and commands", icon: "⌘", href: "/guides/commands" },
    { label: "Upman Lore", detail: "Meet the world and its creators", icon: "☼", href: "/guides/lore" },
  ] },
  { label: "Collection", intro: "Your discoveries, all in one sky.", icon: "✧", items: [
    { label: "My Collection", detail: "See your collected Upmans", icon: "☁", href: "/my-collection" },
    { label: "My Progress", detail: "Track your collection and rarities", icon: "◒", href: "/my-collection#collection-progress" },
    { label: "How to Collect", detail: "Learn how pulls and collecting work", icon: "?", href: "/guides/collect" },
    { label: "Achievements", detail: "Explore the achievement gallery", icon: "✦", href: "/achievements" },
  ] },
  { label: "Community", intro: "A sky shared by many explorers.", icon: "✺", items: [
    { label: "Leaderboards", detail: "Explore the collector ranking", icon: "♛", href: "/community/leaderboards" },
    { label: "Cloud Members", detail: "Find community members", icon: "☁", href: "/community/members" },
    { label: "Top Creators", detail: "Discover the people creating Upmans", icon: "✎", href: "/community/creators" },
    { label: "Community Highlights", detail: "Explore shared discoveries", icon: "✦", href: "/community/highlights" },
  ] },
  { label: "Cloud Worlds", intro: "Creative corners of the community.", icon: "✵", items: [
    { label: "Other Websites", detail: "Visit neighbouring creative worlds", icon: "☁", href: "/guides/worlds" },
    { label: "Art", detail: "Browse community galleries", icon: "🎨", href: "/art" },
    { label: "Projects", detail: "Explore community projects", icon: "🛠️", href: "/projects" },
    { label: "Garticdle", detail: "Daily community OC puzzle", icon: "✨", href: "/garticdle" },
    { label: "Stream", detail: "Visit upreal_’s Garticverse space", icon: "◷", href: "https://garticverse.com/s/upreal_" },
  ] },
  { label: "My Profile", intro: "Make your own corner of the sky.", icon: "✿", auth: true, items: [
    { label: "My Profile", detail: "Open your linked Person profile", icon: "☁", href: "/profile" },
    { label: "Customization", detail: "Customize from your Person profile", icon: "✧", href: "/profile?view=customize" },
    { label: "My Workshop", detail: "Manage and publish your creations", icon: "✎", href: "/profile?view=creations" },
    { label: "Submit an Upman", detail: "Send a design for review", icon: "✧", href: "/submit-upman" },
  ] },
];

export default function Navbar({breach}: {breach:string}) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const navRef = useRef<HTMLElement>(null);

  const openTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const visibleMenus = menus.filter((menu) => !menu.auth || session?.user);

  const clearTimers = useCallback(() => {
    if (openTimer.current) clearTimeout(openTimer.current);
    if (closeTimer.current) clearTimeout(closeTimer.current);
    openTimer.current = null;
    closeTimer.current = null;
  }, []);

  function leaveMenu() {
    clearTimers();
    closeTimer.current = setTimeout(() => setOpenMenu(null), 200);
  }

  const closeNavigation = useCallback(() => {
    clearTimers();
    setOpenMenu(null);
    setMobileOpen(false);
  }, [clearTimers]);

  useEffect(() => {
    const dismiss = (event: Event) => {
      if (!navRef.current?.contains(event.target as Node)) closeNavigation();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;

      closeNavigation();
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
      document.removeEventListener("keydown", escape);
      if (openTimer.current) clearTimeout(openTimer.current);
      if (closeTimer.current) clearTimeout(closeTimer.current);
    };
  }, [openMenu, mobileOpen, closeNavigation]);

  const renderItems = (menu: Menu) => menu.items.map((item) => item.href ? (
    <Link key={item.label} href={item.href} className={styles.item} onClick={closeNavigation}>
      <span className={styles.itemIcon} aria-hidden="true">{item.icon}</span>
      <span><strong>{item.label}</strong><small>{item.detail}</small></span><span className={styles.arrow} aria-hidden="true">↗</span>
    </Link>
  ) : (
    <div key={item.label} className={`${styles.item} ${styles.soon}`}>
      <span className={styles.itemIcon} aria-hidden="true">{item.icon}</span>
      <span><strong>{item.label}</strong><small>{item.detail}</small></span><span className={styles.soonLabel}>Soon</span>
    </div>
  ));

  return (
    <nav ref={navRef} className="v30-reference v30-navigation" aria-label="Primary navigation" onPointerLeave={(event) => { if (event.pointerType === "mouse") leaveMenu(); }} onPointerEnter={() => { if (closeTimer.current) clearTimeout(closeTimer.current); }}>
      <div className="hotbar site-nav-bar" data-breach={breach==="open"?"open":"closed"}>
        <Link href="/" className="brand brand-mark" aria-label="UPMANDEX home" onClick={closeNavigation}>
          <Image src="/v30/upmandex-crest.webp" alt="" aria-hidden="true" width={44} height={44} priority /><span className="brand-wordmark">UPMANDEX</span>
        </Link>
        <div className="destinations">
          {([["Upmans","/upmans"],["Garticdle","/garticdle"],["Customize Profile","/profile?view=customize"],["Stream","/stream"]] as const)
            .map(([name,href])=><Link key={href} href={href} className="navlink portal-link" data-destination={name==="Customize Profile"?"customize":name.toLowerCase()} onClick={closeNavigation}
              aria-current={pathname===href.split("?")[0]||pathname.startsWith(href.split("?")[0]+"/")?"page":undefined}><span className="portal-label">{name}</span></Link>)}
        </div>
        <div className="controls">
          {breach==="open"&&<Link className="breach-rift" href="/cloud-breach"><i className="rift-cut" aria-hidden="true"/><i className="rift-energy" aria-hidden="true"/><i className="rift-dust" aria-hidden="true">✦ · ✧ · ✦</i><i className="rift-stars" aria-hidden="true">✦ <b>·</b> ✧</i><span>Breach Open</span></Link>}
          <ThemeToggle /><LoginButton />
        </div>
      </div>
      {mobileOpen && <div id="mobile-navigation" className={`mobile-navigation ${styles.mobile}`}>
        {visibleMenus.map((menu) => <section key={menu.label} className={styles.mobileGroup}>
          <button type="button" className={styles.mobileTrigger} aria-expanded={openMenu === menu.label} onClick={() => setOpenMenu((current) => current === menu.label ? null : menu.label)}>
            <span aria-hidden="true">{menu.icon}</span> {menu.label}<span aria-hidden="true">{openMenu === menu.label ? "−" : "+"}</span>
          </button>
          {openMenu === menu.label && <div className={styles.mobileItems}>{renderItems(menu)}</div>}
        </section>)}
      </div>}
    </nav>
  );
}

