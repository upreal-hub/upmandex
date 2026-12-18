export const fields = {
  gender: "Gender", species: "Species", hair: "Hair Color", eyes: "Eye Color",
  skin: "Skin / Fur Color", colors: "Main Color(s)", features: "Physical Features", accessories: "Accessories",
} as const;
export type Field = keyof typeof fields;
export const fieldKeys = Object.keys(fields) as Field[];
export type Clues = Partial<Record<Field, string[]>>;
export type Crop = { x: number; y: number; zoom: number; ratio: number };
export const centered: Crop = { x: 0, y: 0, zoom: 1, ratio: 1 };
export type Entry = { id: string; name: string; creator: string; active: boolean; clues: Clues; crop: Crop; hasPortrait: boolean; rev?: string };
const aliases: Record<string, string> = { grey: "gray", n_a: "N/A", "not applicable": "N/A", "n/a": "N/A" };

export function parseClue(input: string): string[] {
  const values = input.split(",").map(value => value.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase()).filter(Boolean)
    .map(value => aliases[value] ?? value).map(value => value === "N/A" ? value : value[0].toUpperCase() + value.slice(1));
  if (values.includes("Unknown") || !values.length) return [];
  const special = values.find(value => value === "None" || value === "N/A");
  if (special) return [special];
  return [...new Set(values)].sort();
}
export function parseCrop(value: unknown): Crop {
  if (!value || typeof value !== "object") return centered;
  const crop = value as Crop;
  const clamp = (n: unknown, min: number, max: number, fallback: number) =>
    typeof n === "number" && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
  return { x: clamp(crop.x,-200,200,0), y: clamp(crop.y,-200,200,0), zoom: clamp(crop.zoom,1,5,1), ratio: clamp(crop.ratio,.03,34,1) };
}
// Classic victory uses an 11rem circle. Budget 2x at 16px/rem on the full image's long edge.
export function classicVictorySize(crop?: Crop) {
  if (!crop) return "portrait";
  const longEdge = 176 * 2 * crop.zoom * Math.max(crop.ratio, 1 / crop.ratio);
  return longEdge <= 512 ? "thumb" : "portrait";
}

// rev (row version) changes on every OC update, so a versioned resized portrait is safe to keep in the browser.
export const portraitUrl = (oc: { id: string; rev?: string }, size?: "thumb" | "portrait") =>
  "/api/garticdle/picture?id=" + encodeURIComponent(oc.id) + (size ? "&size=" + size + (oc.rev ? "&v=" + encodeURIComponent(oc.rev) : "") : "");

export function cropImageStyle(crop: Crop) {
  return {
    width: (Math.max(1,crop.ratio) * crop.zoom * 100) + "%",
    height: (Math.max(1,1/crop.ratio) * crop.zoom * 100) + "%",
    left: (50+crop.x) + "%", top: (50+crop.y) + "%",
  };
}
