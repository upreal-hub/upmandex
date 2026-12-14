"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import QuestJournal from "@/app/quest-journal/QuestJournal";

export default function QuestJournalDialog({children,className}:{children:ReactNode;className:string}) {
  const [open,setOpen]=useState(false);
  const dialog=useRef<HTMLDialogElement>(null);
  const router=useRouter();
  useEffect(()=>{if(open)dialog.current?.showModal();},[open]);
  return <><Link className={className} href="/quest-journal" onClick={event=>{if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;event.preventDefault();setOpen(true);}}>{children}</Link>
    {open&&<dialog ref={dialog} className="v30-reference v30-quest-dialog" aria-label="Quest Journal" onClose={()=>{setOpen(false);router.refresh();}}>
      <header className="quest-modal-head"><h2>Quest Journal</h2><form method="dialog"><button className="button wardrobe-secondary">Close</button></form></header>
      <QuestJournal/>
    </dialog>}
  </>;
}
