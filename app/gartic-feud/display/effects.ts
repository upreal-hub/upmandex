export const effectsScript = `
let settings = { volume: 0, muted: true };
let current;
let effectTimer;
let queue = [];
let cursor = null;
let liveWheel = false;
let soundingTurn = null;
const animations = new Set();
const scoreAnimations = new Map();
const tracks = new Map();
const playing = new Set();
const soundTimers = new Set();
const cues = Object.fromEntries(["intro","question","right","wrong","coin","turn","spin","stop","reveal","finish"].map(name => [name, name]));

function syncVolume() {
  for (const audio of tracks.values()) {
    audio.volume = settings.volume / 100;
    audio.muted = settings.muted;
  }
  if (settings.muted || !settings.volume) stopSound();
}

function playSound(name) {
  let audio = tracks.get(name);
  if (!audio) {
    audio = new Audio("/gartic-feud/sounds/" + name + ".mp3");
    audio.addEventListener("ended", () => playing.delete(audio));
    tracks.set(name, audio);
  }
  if (!playing.has(audio) && playing.size >= 2) {
    const oldest = playing.values().next().value;
    oldest.pause();
    playing.delete(oldest);
  }
  audio.volume = settings.volume / 100;
  audio.muted = settings.muted;
  audio.currentTime = 0;
  playing.add(audio);
  audio.play().then(() => { byId("enable-audio").hidden = true; }).catch(error => {
    playing.delete(audio);
    if (error?.name === "NotAllowedError") byId("enable-audio").hidden = false;
  });
}

function sound(name, offset = 0) {
  if (!name || settings.muted || !settings.volume) return;
  if (!offset) { playSound(name); return; }
  const timer = setTimeout(() => {
    soundTimers.delete(timer);
    if (!settings.muted && settings.volume) playSound(name);
  }, offset * 1000);
  soundTimers.add(timer);
}

function stopTrack(name) {
  const audio = tracks.get(name);
  if (!audio) return;
  audio.pause();
  playing.delete(audio);
}

function reducedMotion() {
  return matchMedia("(prefers-reduced-motion: reduce)").matches ||
    (typeof document !== "undefined" && document.documentElement.dataset.motion === "off");
}

function animate(element, frames, duration, delay = 0, fill = "none") {
  if (!element) return;
  if (reducedMotion()) {
    const { transform: _transform, offset: _offset, ...frame } = frames[frames.length > 2 ? 1 : 0];
    frames = [frame, frame];
  }
  const animation = element.animate(frames, { duration, delay, fill, easing: "ease-out" });
  animations.add(animation);
  animation.finished.catch(() => {}).finally(() => animations.delete(animation));
}

function writeScore(player, score) {
  byId("player" + player).querySelector(".score").textContent = score + " pts";
}

function countScore(event) {
  const { player, points, score } = event;
  const box = byId("player" + player);
  const amount = box.querySelector(".award");
  amount.textContent = "+" + points + " pts";
  const target = amount.getBoundingClientRect?.();
  const source = byId("tiles").children[event.answer]?.getBoundingClientRect?.();
  const travel = source && target ? "translate(" +
    (source.right - target.left - target.width) + "px," +
    (source.top - target.top) + "px)" : "translateY(-42px)";
  animate(amount, [
    { opacity: 0, transform: travel + " scale(.85)" },
    { opacity: 1, offset: .16 },
    { opacity: 1, transform: "translateY(0) scale(1.16)", offset: .64 },
    { opacity: 0, transform: "translateY(14px) scale(.85)" },
  ], 850);
  const start = performance.now();
  const count = now => {
    const progress = Math.min(1, (now - start) / 650);
    writeScore(player, score - Math.round(points * (1 - progress)));
    if (progress < 1) scoreAnimations.set(player, requestAnimationFrame(count));
    else scoreAnimations.delete(player);
  };
  writeScore(player, score - points);
  if (reducedMotion()) writeScore(player, score);
  else scoreAnimations.set(player, requestAnimationFrame(count));
}

function burst(radius = 155, count = 12, origin) {
  if (reducedMotion()) return;
  const anchor = origin?.getBoundingClientRect?.();
  const bounds = byId("burst").getBoundingClientRect?.();
  const x = anchor && bounds ? anchor.x + anchor.width / 2 - bounds.x - bounds.width / 2 : 0;
  const y = anchor && bounds ? anchor.y + anchor.height / 2 - bounds.y - bounds.height * .49 : 0;
  Array.from(byId("burst").children).slice(0, count).forEach((particle, i) => {
    const angle = i * 2.399963;
    const distance = radius * (i % 2 ? .75 : 1);
    const destination = "translate(" + Math.round(x + Math.cos(angle) * distance) + "px," +
      Math.round(y + Math.sin(angle) * distance) + "px) rotate(70deg)";
    animate(particle, [{ opacity: 0, transform: "translate(" + x + "px," + y + "px) scale(.4)" },
      { opacity: .9, offset: .23 }, { opacity: 0, transform: destination }], 840 + i * 28);
  });
}

function applyCue(event) {
  const board = byId("board");
  if (event.kind === "start") {
    animate(byId("show-card"), [
      { opacity: 0, transform: "scale(.96)" }, { opacity: 1, transform: "scale(1)", offset: .18 },
      { opacity: 1, offset: .52 }, { opacity: 0, transform: "scale(1.02)" },
    ], 1420);
    const curtain = byId("show-card");
    Array.from(curtain.children ?? []).slice(0, 2).forEach((cloud, i) =>
      animate(cloud, [{ transform: "translateX(0)" }, { transform: "translateX(" + (i ? 77 : -77) + "%)" }], 980, 140));
    Array.from({ length: 4 }, (_, i) => animate(byId("player" + i), [
      { opacity: .25, transform: "translateY(18px) scale(.95)" },
      { opacity: 1, transform: "translateY(-5px) scale(1.015)", offset: .75 },
      { opacity: 1, transform: "none" },
    ], 500, 100 + i * 90));
    burst(220, 24);
    sound(cues.intro);
    return 1420;
  } else if (event.kind === "question") {
    animate(byId("prompt-wrap"), [
      { opacity: .3, transform: "translateY(13px) scale(.97)" },
      { opacity: 1, transform: "translateY(-4px) scale(1.015)", offset: .72 },
      { opacity: 1, transform: "none" },
    ], 470);
    sound(cues.question);
    return 650;
  } else if (event.kind === "miss") {
    const feedback = byId("wrong");
    animate(feedback, [{ opacity: 0, transform: "scale(.65)" }, { opacity: 1, transform: "scale(1.06)", offset: .16 },
      { opacity: 1, transform: "scale(1)", offset: .62 }, { opacity: 0, transform: "scale(.94)" }], 1250);
    animate(board, [
      { transform: "none" }, { transform: "translateX(-9px) rotate(-.65deg)" },
      { transform: "translateX(8px) rotate(.5deg)" }, { transform: "translateX(-4px)" },
      { transform: "none" },
    ], 390);
    sound(cues.wrong);
  } else if (event.kind === "hit") {
    const tile = byId("tiles").children[event.answer];
    animate(tile, [
      { opacity: .35, transform: "perspective(600px) rotateX(-86deg) scale(.89)" },
      { opacity: 1, transform: "perspective(600px) rotateX(12deg) scale(1.07)", offset: .55 },
      { opacity: 1, transform: "none" },
    ], 530);
    burst(110, 12, tile);
    countScore(event);
    sound(cues.right);
    sound(cues.coin, .36);
  } else if (event.kind === "reveal") {
    sound(cues.reveal);
  } else if (event.kind === "finish") {
    burst(285, 24);
    animate(byId("winners"), [
      { opacity: .3, transform: "scale(.85)" }, { opacity: 1, transform: "scale(1.1)", offset: .65 },
      { opacity: 1, transform: "none" },
    ], 750);
    sound(cues.finish);
  }
  if (event.end || event.kind === "reveal") {
    animate(byId("round-note"), [
      { opacity: 0, offset: 0 }, { opacity: 0, offset: .36 },
      { opacity: 1, offset: .54 }, { opacity: 1, offset: .85 }, { opacity: 0 },
    ], 1450);
    if (event.kind !== "reveal") sound(cues.reveal, .82);
  }
  return event.end ? 1750 : event.kind === "miss" ? 1300 : 1120;
}

function busyScore(player) {
  return scoreAnimations.has(player) ||
    [current, ...queue].some(event => event?.kind === "hit" && event.player === player);
}

function stopWheel() {
  stopTrack(cues.spin);
  liveWheel = false;
}

function clearEffects() {
  stopWheel();
  soundingTurn = null;
  clearTimeout(effectTimer);
  current = undefined;
  queue = [];
  for (const animation of animations) animation.cancel();
  animations.clear();
  for (const frame of scoreAnimations.values()) cancelAnimationFrame(frame);
  scoreAnimations.clear();
  stopSound();
}

function stopSound() {
  for (const timer of soundTimers) clearTimeout(timer);
  soundTimers.clear();
  for (const audio of playing) audio.pause();
  playing.clear();
}

function playPending() {
  if (current || !previous) return;
  current = queue.shift();
  if (!current) {
    if (soundingTurn !== null && previous.active === soundingTurn) sound(cues.turn, .17);
    soundingTurn = null;
    previous.players.forEach((player, i) => writeScore(i, player.score));
    return;
  }
  if (current.question !== previous.number - 1 || (previous.phase === "final" && current.kind !== "finish")) {
    current = undefined;
    playPending();
    return;
  }
  effectTimer = setTimeout(() => {
    current = undefined;
    playPending();
  }, applyCue(current));
}

// Keep a cursor per display instance. A fresh document or a recovered connection starts silently.
function collectEffects(state) {
  settings = state.audio ?? settings;
  syncVolume();
  const events = state.events ?? [];
  const latest = events.at(-1)?.id ?? 0;
  const fresh = cursor === null ? [] : events.filter(event =>
    event.id > cursor && state.serverTime - event.at <= 4500);
  cursor = latest;
  if (fresh.some(event => event.kind === "reset") || (previous && previous.number !== state.number)) clearEffects();
  const spin = fresh.find(event => event.kind === "spin" && event.question === state.number - 1);
  if (spin && state.spinning && !liveWheel) {
    liveWheel = true;
    sound(cues.spin);
  }
  const wheelStopped = !state.spinning && (liveWheel || spin);
  if (wheelStopped) {
    stopWheel();
    if (state.wheelWinner !== null) sound(cues.stop, reducedMotion() ? 0 : .32);
  }
  if ((fresh.length || wheelStopped) && previous?.active !== state.active && state.active !== null)
    soundingTurn = state.active;
  queue.push(...fresh.filter(event => event.kind !== "spin" && event.kind !== "reset" && event.question === state.number - 1));
  return fresh;
}

byId("enable-audio").addEventListener("click", () => sound(cues.turn));
`;
