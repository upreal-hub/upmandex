"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Notifications from "./Notifications";
import { signIn, signOut, useSession } from "next-auth/react";

export default function LoginButton() {
  const { data: session } = useSession();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState(false);
  const [unread,setUnread]=useState<number|null>(null);
  const personId=session?.user?.personId;
  useEffect(()=>{if(!personId)return;const controller=new AbortController();fetch('/api/notifications',{signal:controller.signal,cache:'no-store'}).then(async r=>{if(r.ok){const data=await r.json();setUnread(data.items.filter((item:{unread:boolean})=>item.unread).length)}}).catch(()=>{});return()=>controller.abort()},[personId,open]);
  const control = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const dismiss = (event: Event) => {
      if (!control.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && open) { setOpen(false); trigger.current?.focus(); }
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", dismiss); document.removeEventListener("focusin", dismiss); document.removeEventListener("keydown", escape); };
  }, [open]);

  if (session?.user) {


    return (
      <div ref={control} className="account">
        <button ref={trigger} type="button" className="v30-account-toggle" aria-label="My account" aria-expanded={open} aria-controls="profile-menu" onClick={() => setOpen(!open)}>
          {session.user.image ? (
            <img src={session.user.image} alt="" className="profile-avatar" />
          ) : (
            <span aria-hidden="true" className="profile-avatar profile-avatar-fallback">☁</span>
          )}

          {Boolean(unread)&&<i className="dot" aria-label={`${unread} unread notifications`}/>}
        </button>
        {open && <div id="profile-menu" className="account-menu" onClick={() => setOpen(false)}>
          <Link href="/profile" className="account-primary">My Profile</Link>
          <button type="button" className="account-notifications" onClick={()=>setNotifications(true)}>Notifications {unread!==null&&<small>{unread}</small>}</button>
          {session.user.isAdmin && <Link className="account-admin" href="/admin">Administration</Link>}
          <button type="button" className="account-logout" onClick={() => signOut()}>Log out</button>
        </div>}
        {notifications&&<Notifications onCountChange={setUnread} onClose={()=>setNotifications(false)} />}
      </div>
    );
  }

  return <div ref={control} className="account">
    <button ref={trigger} type="button" className="v30-account-toggle" aria-label="Account menu" aria-expanded={open} onClick={()=>setOpen(!open)}>
      <span aria-hidden="true" className="profile-avatar profile-avatar-fallback">☁</span>
    </button>
    {open&&<div className="account-menu"><button type="button" onClick={()=>signIn("twitch")}>Sign in with Twitch</button></div>}
  </div>;
}
