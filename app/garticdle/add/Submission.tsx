"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Entry } from "@/lib/garticdle-fields";
import Editor from "../Editor";
import styles from "../game.module.css";

const endpoint = "/api/garticdle/submit";
export default function Submission() {
  const router = useRouter();
  const [records, setRecords] = useState<Pick<Entry, "creator" | "clues">[]>([]);
  const [outcome, setOutcome] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    void fetch(endpoint, { signal: controller.signal }).then(async response => {
      if (response.ok) setRecords((await response.json()).records);
    }).catch(() => {});
    return () => controller.abort();
  }, []);
  async function submit(form: FormData) {
    setMessage("");
    try {
      const response = await fetch(endpoint, { method: "POST", body: form });
      const result = await response.json();
      if (!response.ok) {
        setMessage(result.error ?? "Could not submit this OC.");
        return;
      }
      setOutcome(true);
    } catch { setMessage("Could not submit this OC. Please try again."); }
  }
  return <main className={styles.page}><div className={styles.shell}>
    <Link href="/garticdle" className={styles.back}>← Garticdle home</Link>
    {outcome ? <section className={styles.panel}>
      <h1>OC added</h1>
      <p>Your OC is now available in the Garticdle catalogue.</p>
      <div className={styles.gameTools}><Link href="/garticdle/daily">Play Garticdle</Link>
        <button type="button" onClick={() => setOutcome(false)}>Add another OC</button></div>
    </section> : <Editor records={records} submission save={submit} cancel={() => router.push("/garticdle")}/>}
    {message && <p role="alert" className={styles.panel}>{message}</p>}
  </div></main>;
}
