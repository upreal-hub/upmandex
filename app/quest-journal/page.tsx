import QuestJournal from "./QuestJournal";
import Link from "next/link";
export default function QuestJournalPage() {
  return <div className="v30-reference"><main className="quest-reference-page">
    <header className="head"><h1>Quest Journal</h1><Link className="button wardrobe-secondary" href="/profile?view=customize">Customize Profile</Link></header>
    <QuestJournal />
  </main></div>;
}
