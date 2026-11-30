import { randomBytes } from "node:crypto";
import { effectsScript } from "./effects";
import { ambienceMarkup, playerMarkup, stageMarkup, stageStyles } from "./stage";

const script = `
const byId = id => document.getElementById(id);
const status = byId("status");
const options = new URLSearchParams(location.search);
const guides = options.get("guides") === "1";
if (guides) document.documentElement.dataset.guides = "on";
if (options.get("motion") === "off") document.documentElement.dataset.motion = "off";
let token = location.hash.slice(1);
try {
  if (token) sessionStorage.setItem("gartic-feud-token", token);
  else if (!guides) token = sessionStorage.getItem("gartic-feud-token") || "";
} catch {}
let previous;
let wheelFade;
let wheelResultTimer;
let wheelMotion;
${effectsScript}
function node(tag, text) {
  const item = document.createElement(tag);
  item.textContent = text;
  return item;
}
function appendStats(caption, stats, live, stagger) {
  const block = node("div", "");
  block.className = "answer-stat";
  const number = typeof stats.value === "number" ? node("span", "") : null;
  const formatted = new Intl.NumberFormat("en-US");
  if (number) {
    const unit = stats.unit ? " " + stats.unit : "";
    number.textContent = formatted.format(stats.value) + unit;
    block.append(number);
  }
  if (stats.detail) block.append(node("span", stats.detail));
  if (stats.source) block.title = stats.source;
  if (!block.children.length) return;
  caption.append(block);
  if (!live || reducedMotion()) return;
  const delay = 340 + stagger * 55;
  animate(block, [{ opacity: 0, transform: "translateY(5px)" }, { opacity: 1, transform: "none" }], 260, delay, "backwards");
  if (number) {
    const start = performance.now() + delay;
    const count = now => {
      if (!number.isConnected) return;
      const progress = Math.max(0, Math.min(1, (now - start) / 390));
      number.textContent = formatted.format(Math.round(stats.value * progress)) + (stats.unit ? " " + stats.unit : "");
      if (progress < 1) requestAnimationFrame(count);
    };
    number.textContent = "0" + (stats.unit ? " " + stats.unit : "");
    requestAnimationFrame(count);
  }
}
function hideWheel() {
  clearTimeout(wheelFade);
  clearTimeout(wheelResultTimer);
  wheelMotion?.cancel();
  byId("wheel").hidden = true;
  byId("disc").classList.remove("spinning");
}
function renderWheel(state, live, fresh) {
  const wheel = byId("wheel");
  const disc = byId("disc");
  const result = byId("roulette-result");
  if (state.spinning) {
    clearTimeout(wheelFade);
    if (!previous?.spinning || wheel.hidden) {
      wheelMotion?.cancel();
      disc.style.transform = "";
      disc.classList.remove("landed");
      for (const label of disc.children) label.classList.remove("selected");
      disc.classList.add("spinning");
    }
    result.hidden = true;
    wheel.hidden = false;
    return;
  }
  const winner = state.wheelWinner;
  const sameQuestion = previous?.number === state.number;
  const justStopped = live && ((sameQuestion && previous?.spinning) || fresh.some(event => event.kind === "spin"));
  if (state.phase !== "playing" || state.attemptsLeft !== 8 || winner === null || (!sameQuestion && !justStopped)) {
    hideWheel();
    return;
  }
  if (!justStopped) return;
  const matrix = getComputedStyle(disc).transform;
  const rotation = matrix === "none" ? 0 : new DOMMatrixReadOnly(matrix);
  const from = rotation ? Math.atan2(rotation.b, rotation.a) * 180 / Math.PI : 0;
  const stop = -90 * winner;
  const destination = from + ((stop - from + 900) % 360 - 180);
  const duration = reducedMotion() ? 0 : 460;
  disc.classList.remove("spinning");
  disc.style.transform = "rotate(" + stop + "deg)";
  if (duration) {
    wheelMotion = disc.animate([
      { transform: "rotate(" + from + "deg)" },
      { transform: "rotate(" + (destination + Math.sign(destination - from) * 3) + "deg)", offset: .84 },
      { transform: "rotate(" + destination + "deg)" },
    ], { duration, easing: "cubic-bezier(.18,.7,.25,1)" });
  }
  result.textContent = "First player: " + (winner + 1) + " · " + state.players[winner].name;
  wheel.hidden = false;
  const settle = () => {
    disc.classList.add("landed");
    Array.from(disc.children).forEach((label, i) => {
      label.classList.toggle("selected", i === winner);
      label.style.setProperty("--label-angle", -stop + "deg");
    });
    result.hidden = false;
    burst(178, 16);
  };
  if (duration) wheelResultTimer = setTimeout(settle, duration);
  else settle();
  clearTimeout(wheelFade);
  wheelFade = setTimeout(hideWheel, 1700);
}
function render(state, live, fresh) {
  const questionChanged = previous?.number !== state.number || previous?.prompt !== state.prompt;
  const introducing = fresh.some(event => event.kind === "start" || event.kind === "question");
  const revealing = live && previous?.number === state.number && previous.phase !== "revealed" && state.phase === "revealed";
  const awarded = new Set(fresh.filter(event => event.kind === "hit").map(event => event.answer));
  const suffix = state.prompt ? " · Question " + state.number + "/12" : "";
  const winner = state.wheelWinner !== null ? " · First player: " + state.players[state.wheelWinner].name : "";
  const turn = state.spinning ? "Wheel spinning…"
    : state.active !== null ? "Turn: " + state.players[state.active].name + winner
    : state.phase === "ready" ? "Waiting for the wheel"
    : state.phase === "revealed" ? "Question complete" + winner : "";
  status.textContent = state.prompt ? turn + " · " + state.attemptsLeft + (state.attemptsLeft === 1 ? " attempt left" : " attempts left") : "";
  byId("counter").textContent = suffix ? suffix.slice(3) : "Cloud Party Edition";
  byId("demo").hidden = !state.demo;
  const prompt = byId("prompt");
  const promptText = state.prompt || (state.phase === "final" ? "Final standings" : "The game is about to begin");
  if (questionChanged && introducing && previous?.prompt && !reducedMotion()) {
    const outgoing = byId("prompt-out");
    outgoing.textContent = previous.prompt;
    animate(outgoing, [
      { opacity: 1, transform: "none" },
      { opacity: 0, transform: "translateY(-18px) scale(.96)" },
    ], 230);
  }
  prompt.textContent = promptText;
  prompt.classList.toggle("long-prompt", promptText.length > 90);
  renderWheel(state, live, fresh);
  state.players.forEach((player, i) => {
    const box = byId("player" + i);
    box.classList.toggle("active", i === state.active);
    box.classList.toggle("long-name", player.name.length > 18);
    box.querySelector(".player-name").textContent = player.name;
    if (!busyScore(i)) writeScore(i, player.score);
    const label = byId("wheel-name" + i);
    label.textContent = player.name;
    label.parentElement.classList.toggle("long", player.name.length > 13);
  });
  const tiles = byId("tiles");
  if (questionChanged) tiles.replaceChildren();
  state.answers.forEach((answer, i) => {
    if (!questionChanged && JSON.stringify(previous.answers[i]) === JSON.stringify(answer)) return;
    const tile = node("div", "");
    tile.className = "tile";
    if (answer && answer.text.length > 46) tile.classList.add("long-answer");
    if (answer) {
      tile.classList.add("open");
      if (revealing && !awarded.has(i)) tile.classList.add("reveal-wave");
      else if (live && !questionChanged) tile.classList.add("revealing");
    }
    if (introducing) tile.classList.add("is-entering");
    const caption = node("div", "");
    caption.className = "answer-caption";
    caption.append(node("span", answer ? answer.text : "—"));
    if (answer?.stats) appendStats(caption, answer.stats, live && !questionChanged, revealing && !awarded.has(i) ? i : 0);
    tile.append(node("span", String(i + 1)), caption, node("strong", answer ? String(answer.points) : ""));
    if (tiles.children[i]) tiles.children[i].replaceWith(tile);
    else tiles.append(tile);
  });
  const rank = byId("rank");
  const winners = byId("winners");
  winners.hidden = state.phase !== "final";
  if (state.phase === "final") {
    const ranked = [...state.players].sort((a, b) => b.score - a.score || a.number - b.number);
    const shared = ranked.filter(player => player.score === ranked[0].score);
    winners.textContent = (shared.length === 1 ? "Winner: " : "Joint winners: ") + shared.map(player => player.name).join(" & ");
    const entries = ranked.map(player => {
      const place = ranked.findIndex(other => other.score === player.score) + 1;
      const row = node("li", "#" + place + " · " + player.name + " · " + player.score + " pts");
      row.classList.toggle("first", place === 1);
      row.setAttribute("data-place", String(place));
      return row;
    });
    if (previous?.phase !== "final" || JSON.stringify(previous.players) !== JSON.stringify(state.players)) {
      rank.classList.toggle("celebrate", live && previous?.phase !== "final");
      rank.replaceChildren(...entries);
    }
  } else rank.replaceChildren();
  previous = state;
}
async function refresh() {
  try {
    const response = await fetch("/api/gartic-feud/display", {
      headers: { Authorization: "Bearer " + token }, cache: "no-store", credentials: "omit",
      signal: AbortSignal.timeout(4500)
    });
    if (response.status === 401 || response.status === 403) {
      clearEffects();
      hideWheel();
      byId("stage").hidden = byId("demo").hidden = true;
      status.textContent = "This OBS link is invalid or expired. Ask the host for a new link.";
      return;
    }
    if (!response.ok) throw new Error();
    const state = await response.json();
    const live = cursor !== null;
    const fresh = collectEffects(state);
    render(state, live, fresh);
    playPending();
    byId("stage").hidden = false;
  } catch {
    clearEffects();
    hideWheel();
    cursor = null;
    status.textContent = "Connection lost. Reconnecting…";
  }
  setTimeout(refresh, 750);
}
if (token) void refresh();
else if (guides) {
  byId("stage").hidden = false;
  byId("prompt").textContent = "OBS placement preview";
  status.textContent = "Remove ?guides=1 before going live.";
} else status.textContent = "Open the OBS link from the host panel.";
`;

export function GET() {
  const nonce = randomBytes(18).toString("base64");
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Gartic Feud · OBS</title>
<style nonce="${nonce}">${stageStyles}</style></head><body><main>${ambienceMarkup}
<header><p>UPMANDEX Anniversary</p><h1>Gartic <span>Feud</span></h1></header>
<p id="demo" hidden>Demo · Sample questions</p>
<div id="stage" hidden>
<aside class="zone" id="chat-zone"><h2>LIVE CHAT</h2><div class="source-space" aria-hidden="true"><span>Twitch chat</span></div></aside>
<aside class="zone" id="host-zone"><h2>UPREAL</h2><div class="source-space" aria-hidden="true"><span>Host PNGTuber</span></div></aside>
<section id="board"><div id="prompt-wrap"><p id="counter">Cloud Party Edition</p><h2 id="prompt"></h2><p id="prompt-out" aria-hidden="true"></p></div>
${stageMarkup}<div id="wrong" aria-hidden="true">✕</div>
<div id="wheel" role="group" aria-label="Streamer wheel" hidden><div id="wheel-frame"><div id="disc">
${[1, 2, 3, 4].map((number, i) => `<span class="wheel-label"><span class="wheel-text"><strong>${number}</strong><span id="wheel-name${i}"></span></span></span>`).join("")}
</div></div><p id="roulette-result" hidden></p></div><div id="tiles"></div><ol id="rank"></ol></section>
<div id="player-strip">${playerMarkup}</div>
</div><p id="status" aria-live="polite">Connecting…</p><button type="button" id="enable-audio" hidden>Enable audio</button>
</main><script nonce="${nonce}">${script}</script></body></html>`, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex, nofollow",
      "Content-Security-Policy": `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; connect-src 'self'; media-src 'self'; frame-ancestors 'none'; base-uri 'none'`,
    },
  });
}
