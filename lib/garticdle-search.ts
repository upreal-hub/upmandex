import type { Choice } from "./garticdle";

export function normalize(value: string) {
  return value.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().trim().replace(/\s+/gu, " ");
}

export function searchChoices(choices: Choice[], query: string, guessed: string[]) {
  const term = normalize(query);
  if (!term) return [];
  const tried = new Set(guessed);
  return choices.filter(oc => !tried.has(oc.id) && normalize(oc.name + " " + oc.creator).includes(term))
    .sort((a, b) => Number(normalize(b.name).startsWith(term)) - Number(normalize(a.name).startsWith(term)))
    .slice(0, 8);
}
