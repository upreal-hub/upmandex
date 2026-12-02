"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import Portrait from "./Portrait";
import { fields, fieldKeys } from "@/lib/garticdle-fields";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Choice, DailyState, Match } from "@/lib/garticdle";
import { searchChoices } from "@/lib/garticdle-search";
import styles from "./game.module.css";

const columns = ["Creator", ...fieldKeys.map(field => fields[field])];
const marks: Record<Match, string> = { exact: "✓", partial: "≈", different: "×", unknown: "?" };
const matchLabels: Record<Match, string> = { exact: "Exact", partial: "Partial", different: "Different", unknown: "Unknown" };
const emoji: Record<Match, string> = { exact: "🟩", partial: "🟨", different: "🟥", unknown: "⬜" };

async function loadDaily(endpoint: string, signal?: AbortSignal): Promise<DailyState> {
  const response = await fetch(endpoint, { cache: "no-store", signal });
  if (!response.ok) throw new Error("Daily unavailable");
  return response.json();
}

export function Countdown({ until, onEnd }: { until: number; onEnd: () => void }) {
  const [seconds, setSeconds] = useState<number>();
  useEffect(() => {
    let ended = false;
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      setSeconds(remaining);
      if (!remaining && !ended) { ended = true; onEnd(); }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [until, onEnd]);
  const digits = seconds === undefined ? "—:—:—" : [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(value => value.toString().padStart(2, "0")).join(":");
  return <div className={styles.timer}><span>Next Daily · Paris</span><strong>{digits}</strong></div>;
}

export default function Garticdle({ pixel = false }: { pixel?: boolean }) {
  const requestedPractice = useSearchParams().get("practice");
  const practice = pixel ? null : requestedPractice;
  const endpoint = (pixel ? "/api/garticdle/pixel" : "/api/garticdle") + (practice ? "?practice=" + encodeURIComponent(practice) : "");
  const [access, setAccess] = useState<{admin?:boolean}>({});
  useEffect(() => {
    void fetch("/api/garticdle/admin",{cache:"no-store"}).then(r=>r.json()).then(setAccess,()=>{});
  }, []);
  const [daily, setDaily] = useState<DailyState>();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");
  const [shareText, setShareText] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const guessing = useRef(false);
  const applyDaily = useCallback((next: DailyState) => {
    setDaily(next);
    setQuery("");
    setShareText("");
    setNotice("");
  }, []);
  const refresh = useCallback(() => {
    void loadDaily(endpoint).then(applyDaily, () => setNotice("Could not load the Daily. Please try again."));
  }, [applyDaily, endpoint]);
  useEffect(() => {
    const request = new AbortController();
    void loadDaily(endpoint, request.signal).then(applyDaily, () => {
      if (!request.signal.aborted) setNotice("Could not load the Daily. Please try again.");
    });
    return () => request.abort();
  }, [applyDaily, endpoint]);

  const suggestions = useMemo(() => {
    if (!daily) return [];
    return searchChoices(daily.choices, query, daily.attempts.map(row => row.choice.id));
  }, [daily, query]);

  async function submit(choice: Choice) {
    if (!daily || guessing.current || daily.answer) return;
    guessing.current = true;
    setPending(true);
    setNotice("");
    try {
      const response = await fetch(endpoint, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: choice.id, date: daily.date }),
      });
      const result = await response.json();
      if (!response.ok) {
        if (result.state) setDaily(result.state);
        setNotice(result.error ?? "Could not save your guess.");
        return;
      }
      setDaily(result);
      setQuery("");
      setSelected(0);
    } catch { setNotice("Could not save your guess. Please try again."); }
    finally {
      guessing.current = false;
      setPending(false);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }

  async function share() {
    if (!daily?.answer) return;
    const count = daily.attempts.length;
    const grid = daily.attempts.slice(-12).map(row => pixel ? (row.correct ? "🟩" : "🟪") : row.cells.map(cell => emoji[cell.match]).join("")).join("\n");
    const result = (practice ? "Garticdle practice" : (pixel ? "Garticdle Pixel #" : "Garticdle Classic #") + daily.number) + " · " + count + (count === 1 ? " guess" : " guesses") + "\n" + (count > 12 ? "…\n" : "") + grid;
    try {
      await navigator.clipboard.writeText(result);
      setNotice("Result copied.");
    } catch {
      setShareText(result);
      setNotice("Select and copy your result.");
    }
  }

  return <main className={styles.page}>
    <div className={styles.shell}>
      <Link href="/garticdle" className={styles.back}>← Garticdle home</Link>
      <header className={styles.hero}>
        <span className={styles.sparkleOne} aria-hidden="true">✦</span><span className={styles.sparkleTwo} aria-hidden="true">✧</span>
        <div className={styles.heroCopy}>
          <div className={styles.daily}>{practice && daily ? "Local practice" : daily ? "Daily #" + String(daily.number).padStart(3, "0") : "Daily challenge"}</div>
          <h1>{pixel ? "Pixel" : "Classic"} <span>Daily</span></h1>
          <p>{pixel ? "An OC is hidden in the pixels. Each miss sharpens the picture." : "Follow nine clues to discover today’s community OC."}</p>
          {daily && !practice && <Countdown until={daily.endsAt} onEnd={refresh} />}
        </div>
        <div className={daily?.answer ? styles.revealed : styles.mystery}>
          {!pixel && <Portrait character={daily?.answer ?? undefined} />}
          <strong>{daily?.answer?.name ?? "Mystery OC"}</strong>
          {daily?.answer && <span>by {daily.answer.creator}</span>}
        </div>
      </header>

      <section className={styles.board} aria-label="Daily puzzle">
        {pixel && daily?.hasImage && <div className={styles.pixelFrame}>
          {/* eslint-disable-next-line @next/next/no-img-element -- server supplies the image permitted for this session */}
          <img alt={daily.answer ? "Original illustration for " + daily.answer.name : "Pixelated mystery illustration"}
            src={"/api/garticdle/pixel/image?day="+daily.date+"&revision="+daily.attempts.length} />
        </div>}
        <div className={styles.gameTools}>
          <Link href={"/garticdle/leaderboards?mode="+(pixel?"pixel":"classic")}>Leaderboard</Link>
          {access.admin && <Link href="/garticdle/admin">Manage OCs</Link>}
          {practice && daily && <button type="button" onClick={async()=>{
            const response=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({reset:true})});
            if(response.ok)applyDaily(await response.json());
          }}>Reset practice</button>}
        </div>
        {daily?.paused ? <p>Today’s Daily is paused. Try again tomorrow.</p>
          : daily && (!daily.choices.length || (pixel && !daily.hasImage)) && <p>{pixel ? "No illustrated OCs are available yet." : "No active OCs are available yet."}</p>}
        {daily?.answer ? <div className={styles.win}>
          <div><h2>Daily solved!</h2><p>{daily.attempts.length === 1 ? "Solved in 1 guess." : "Solved in " + daily.attempts.length + " guesses."}</p></div>
          {daily.elapsedMs != null && <span className={styles.scoreTime}>{(daily.elapsedMs/1000).toFixed(1)} seconds</span>}
          <button type="button" className={styles.action} onClick={share}>Copy result</button>
        </div> : <div className={styles.guess}>
          <label htmlFor="garticdle-search">Make a guess</label>
          <input ref={inputRef} id="garticdle-search" autoComplete="off" disabled={!daily?.choices.length || daily.paused || (pixel && !daily.hasImage) || pending}
            placeholder="Search OC name or creator…" value={query} role="combobox" aria-autocomplete="list"
            aria-expanded={suggestions.length > 0} aria-controls="garticdle-suggestions"
            aria-activedescendant={suggestions[selected] ? "garticdle-option-" + selected : undefined}
            onChange={event => { setQuery(event.target.value); setSelected(0); }}
            onKeyDown={event => {
              if (event.key === "Escape") { setQuery(""); return; }
              if (!suggestions.length) return;
              if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                event.preventDefault();
                const offset = event.key === "ArrowDown" ? 1 : -1;
                setSelected((selected + offset + suggestions.length) % suggestions.length);
              } else if (event.key === "Enter" && suggestions[selected]) {
                event.preventDefault();
                void submit(suggestions[selected]);
              }
            }} />
          {suggestions.length > 0 && <ul className={styles.suggestions} id="garticdle-suggestions" role="listbox" aria-label="Matching characters">
            {suggestions.map((character, i) => <li key={character.id} id={"garticdle-option-" + i} role="option"
              aria-selected={i === selected} onMouseDown={event => event.preventDefault()} onClick={() => void submit(character)}>
              {!pixel && <Portrait character={character} />}<span><b>{character.name}</b><small>by {character.creator}</small></span><i aria-hidden="true">↵</i>
            </li>)}
          </ul>}
          {daily && query.trim() && !suggestions.length && <p>No unguessed characters match.</p>}
        </div>}
        {shareText && <textarea aria-label="Result to copy" readOnly value={shareText} />}
        {notice && <p className={styles.notice} role="status">{notice}</p>}
        {!daily && notice && <button className={styles.action} onClick={refresh}>Try again</button>}
        {!daily && !notice && <p role="status">Loading today’s Daily…</p>}

        {!pixel && <div className={styles.legend} aria-label="Result key">
          {Object.entries(matchLabels).map(([key, label]) => <span className={styles[key as Match]} key={key}>{marks[key as Match]} {label}</span>)}
        </div>}
        {pixel && !!daily?.attempts.some(row=>!row.correct) && <ul className={styles.pixelGuesses} aria-label="Incorrect guesses">{daily.attempts.filter(row=>!row.correct).map(row=><li key={row.choice.id}>{row.choice.name} · {row.choice.creator}</li>)}</ul>}
        {!pixel && daily && daily.attempts.length > 0 && <div className={styles.tableWrap} tabIndex={0} role="region" aria-label="Guess comparison">
          <table><thead><tr><th scope="col">OC</th>{columns.map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
          <tbody>{[...daily.attempts].reverse().map(row => <tr key={row.choice.id}>
            <th scope="row"><Portrait character={row.choice} /><span>{row.choice.name}</span></th>
            {row.cells.map((cell, index) => <td key={columns[index]} className={styles[cell.match]}>
              <span className={styles.cellMark} aria-label={matchLabels[cell.match]}>{marks[cell.match]}</span>
              <span>{cell.values.join(" · ") || "Unknown"}</span>
            </td>)}
          </tr>)}</tbody></table>
        </div>}
        <details className={styles.rules}>
          <summary>How to play</summary>
          <p>{pixel ? "Each incorrect guess reveals more pixels. The original illustration appears after victory." : "Choose an OC to compare nine attributes. Yellow marks a partial match and gray marks unknown information."}</p>
          <p>The Daily resets at midnight in Paris. Sign in with Twitch to appear on the leaderboard.</p>
        </details>
      </section>
    </div>
  </main>;
}
