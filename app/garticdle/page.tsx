import type { Metadata } from "next";
import Link from "next/link";
import styles from "./game.module.css";

export const metadata: Metadata = {
  title: "Garticdle · UPMANDEX",
  description: "Guess a different Gartic Phone community OC every day.",
};

export default function GarticdlePage() {
  return <main className={styles.page}>
    <div className={styles.lobby}>
      <header>
        <h1>Gartic<span>dle</span></h1>
        <p>Guess a Gartic Phone community OC every day.</p>
      </header>
      <Link href="/garticdle/daily" className={styles.playCard}>
        <span aria-hidden="true">✦</span>
        <strong>PLAY GARTICDLE</strong>
        <small>Daily puzzle</small>
      </Link>
      <div className={styles.lobbyCards}>
        <div className={styles.comingCard}><span aria-hidden="true">✧</span><strong>More Coming</strong></div>
        <Link href="/garticdle/add"><span aria-hidden="true">＋</span><strong>Add an OC</strong></Link>
      </div>
    </div>
  </main>;
}
