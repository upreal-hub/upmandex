export type Result = { mode: "Classic" | "Pixel"; daily: number; seconds: number; rows: number[][] };
export type CardPlayer = { name: string; avatar?: string; streak?: number };
const background = "/garticdle/share-background.webp";

function loadImage(src: string, cors = false) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    if (cors) image.crossOrigin = "anonymous";
    image.src = src;
  });
}

export async function makeResultCard(result: Result, player: CardPlayer) {
  const [base, avatar] = await Promise.all([
    loadImage(background),
    // Anonymous CORS rejects unapproved cross-origin responses before they can taint the canvas.
    player.avatar && loadImage(player.avatar, true).catch(() => undefined),
  ]);
  if (base.naturalWidth !== base.naturalHeight) throw new Error("The card background must be square.");
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1080;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Image rendering is unavailable.");
  const ctx = context;
  ctx.drawImage(base, 0, 0, 1080, 1080);
  function panel(x: number, y: number, w: number, h: number, color: string, radius: number, outline?: string) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fill();
    if (outline) {
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  function text(value: string, y: number, size: number, maxWidth = 800, x = 540) {
    ctx.save();
    ctx.fillStyle = "#fff";
    ctx.shadowColor = "#062f68c9";
    ctx.shadowBlur = 7;
    ctx.shadowOffsetY = 3;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `900 ${size}px "Arial Rounded MT Bold", "Nunito", "Trebuchet MS", sans-serif`;
    const characters = Array.from(value);
    while (ctx.measureText(value).width > maxWidth && characters.length > 1) {
      characters.pop();
      value = characters.join("") + "…";
    }
    ctx.fillText(value, x, y);
    ctx.restore();
  }
  text("☁ Garticdle", 126, 78);
  text(`${result.mode} Daily #${result.daily}`, 191, 35);
  const avatarSize = 156;
  const avatarY = 228;
  const avatarCenter = avatarY + avatarSize / 2;
  ctx.beginPath();
  ctx.arc(540, avatarCenter, avatarSize / 2 + 5, 0, 2 * Math.PI);
  ctx.fillStyle = "#fff";
  ctx.fill();
  if (avatar) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(540, avatarCenter, avatarSize / 2, 0, 2 * Math.PI);
    ctx.clip();
    const side = Math.min(avatar.naturalWidth, avatar.naturalHeight);
    ctx.drawImage(avatar, (avatar.naturalWidth - side) / 2, (avatar.naturalHeight - side) / 2, side, side,
      540 - avatarSize / 2, avatarY, avatarSize, avatarSize);
    ctx.restore();
  } else {
    ctx.beginPath();
    ctx.arc(540, avatarCenter, avatarSize / 2, 0, 2 * Math.PI);
    ctx.fillStyle = "#164b83";
    ctx.fill();
    text(player.name.slice(0, 1).toUpperCase(), avatarCenter, 68);
  }
  text(player.name, 422, 53, 740);
  const firstTry = result.rows.length === 1;
  text(firstTry ? "First Try!" : "Daily Solved!", 478, 45);
  const stats = [
    { label: firstTry ? "Guess" : "Guesses", value: String(result.rows.length) },
    { label: "Time", value: `${result.seconds.toFixed(1)} s` },
    { label: "Daily Streak", value: player.streak === undefined ? "—" : `${player.streak} d` },
  ];
  stats.forEach(({ label, value }, i) => {
    const x = 314 + i * 226;
    panel(x - 103, 521, 206, 107, "#062f68b8", 24);
    text(value, 558, 48, 180, x);
    text(label, 603, 23, 180, x);
  });
  const rows = result.rows.slice(-8);
  // Match, partial match, miss and unknown use the V3 comparison palette.
  const different = "#f9dde4";
  const exact = "#d7f3e5";
  const unknown = "#ebebf4";
  const classicColors = [different, "#f9eac0", exact, unknown];
  const tileOutline = "#173b73b3";
  if (result.mode === "Classic") {
    const side = 35;
    const pitch = 38;
    const top = 792 - (rows.length * pitch - (pitch - side)) / 2;
    const left = 540 - (8 * pitch + side) / 2;
    rows.forEach((row, i) => row.slice(0, 9).forEach((value, j) => {
      panel(left + j * pitch, top + i * pitch, side, side, classicColors[value] ?? unknown, 7, tileOutline);
    }));
  } else {
    const side = 56;
    const pitch = 66;
    const left = 540 - ((rows.length - 1) * pitch + side) / 2;
    rows.forEach(([value], i) => {
      panel(left + i * pitch, 792 - side / 2, side, side, value === 2 ? exact : different, 10, tileOutline);
    });
  }
  if (result.rows.length > rows.length) text("Last 8 guesses shown", 959, 22);
  text("upmandex.com/garticdle", 1001, 31);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("PNG export failed.")), "image/png");
  });
}
