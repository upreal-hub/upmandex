import "server-only";

import { demoSetup, upgradeDemo, type Game, type Question, type Setup } from "./gartic-feud";

const questions: Question[] = [
  {
    text: "Name one of the 8 most viewed custom Gartic Phone modes on NataDeGallery.",
    answers: [
      { text: "Egg Mode", points: 30, stats: { value: 1503, unit: "views", source: "NataDeGallery" } },
      { text: "Preggomode", points: 20, stats: { value: 1414, unit: "views", source: "NataDeGallery" } },
      { text: "Music Mode", points: 15, stats: { value: 1404, unit: "views", source: "NataDeGallery" } },
      { text: "Ross", points: 12, stats: { value: 1255, unit: "views", source: "NataDeGallery" } },
      { text: "Oiled Up", points: 9, stats: { value: 1195, unit: "views", source: "NataDeGallery" } },
      { text: "Sticky Prompts", points: 6, stats: { value: 1192, unit: "views", source: "NataDeGallery" } },
      { text: "Slices", points: 5, stats: { value: 919, unit: "views", source: "NataDeGallery" } },
      { text: "Personify", points: 3, stats: { value: 852, unit: "views", source: "NataDeGallery" } },
    ],
  },
  {
    text: "Name one of the 8 creators credited on the most custom modes on NataDeGallery.",
    answers: [
      { text: "NataDeBarbie", points: 30, stats: { value: 43, unit: "modes", source: "NataDeGallery" } },
      { text: "SillyV", points: 20, stats: { value: 14, unit: "modes", source: "NataDeGallery" } },
      { text: "Fubuki_i_", points: 15, stats: { value: 13, unit: "modes", source: "NataDeGallery" } },
      { text: "allekins211", points: 11, stats: { value: 11, unit: "modes", source: "NataDeGallery" } },
      { text: "maooooooopu", points: 6, stats: { value: 5, unit: "modes", source: "NataDeGallery" } },
      { text: "PsyloXV", points: 6, stats: { value: 5, unit: "modes", source: "NataDeGallery" } },
      { text: "RottenAppleee", points: 6, stats: { value: 5, unit: "modes", source: "NataDeGallery" } },
      { text: "upreal", points: 6, stats: { value: 5, unit: "modes", source: "NataDeGallery" } },
    ],
  },
  {
    text: "Name one of the 8 artists who have made fan art for the most different creators on Silly Gallery.",
    answers: [
      { text: "SillyV", points: 30, stats: { value: 113, unit: "different creators", source: "Silly Gallery" } },
      { text: "Marie_Lies", points: 20, stats: { value: 91, unit: "different creators", source: "Silly Gallery" } },
      { text: "TwistedPixel66", points: 15, stats: { value: 90, unit: "different creators", source: "Silly Gallery" } },
      { text: "Lupus_323", points: 12, stats: { value: 85, unit: "different creators", source: "Silly Gallery" } },
      { text: "VixiPixiPlays", points: 9, stats: { value: 80, unit: "different creators", source: "Silly Gallery" } },
      { text: "MrBurgar", points: 6, stats: { value: 78, unit: "different creators", source: "Silly Gallery" } },
      { text: "CheesyNuggyNuggy", points: 5, stats: { value: 67, unit: "different creators", source: "Silly Gallery" } },
      { text: "Madhare_Art", points: 3, stats: { value: 61, unit: "different creators", source: "Silly Gallery" } },
    ],
  },
  {
    text: "Name a Gartic OC with animal features.",
    answers: [
      { text: "Smore", points: 30, stats: { detail: "Survey ranking" } },
      { text: "Zara", points: 20, stats: { detail: "Survey ranking" } },
      { text: "Pokkilou", points: 15, stats: { detail: "Survey ranking" } },
      { text: "Mumo", points: 12, stats: { detail: "Survey ranking" } },
      { text: "Karu", points: 9, stats: { detail: "Survey ranking" } },
      { text: "Folksy", points: 6, stats: { detail: "Survey ranking" } },
      { text: "Sashykitty", points: 5, stats: { detail: "Survey ranking" } },
      { text: "Artza", points: 3, stats: { detail: "Survey ranking" } },
    ],
  },
  {
    text: "Name one of the 8 creators with the most registered OCs on Silly Gallery.",
    answers: [
      { text: "drybones_lover", points: 30, stats: { value: 36, unit: "OCs", source: "Silly Gallery" } },
      { text: "allekins211", points: 20, stats: { value: 27, unit: "OCs", source: "Silly Gallery" } },
      { text: "itsnear2", points: 14, stats: { value: 25, unit: "OCs", source: "Silly Gallery" } },
      { text: "vapidwater22", points: 14, stats: { value: 25, unit: "OCs", source: "Silly Gallery" } },
      { text: "lupus_323", points: 9, stats: { value: 23, unit: "OCs", source: "Silly Gallery" } },
      { text: "unfortunateservants", points: 6, stats: { value: 19, unit: "OCs", source: "Silly Gallery" } },
      { text: "mrburgar", points: 4, stats: { value: 17, unit: "OCs", source: "Silly Gallery" } },
      { text: "gistlylunar", points: 3, stats: { value: 16, unit: "OCs", source: "Silly Gallery" } },
    ],
  },
  {
    text: "What's the first thing that comes to mind when someone says \"Gartic Phone\"?",
    answers: [
      { text: "Art / Drawing", points: 30, stats: { detail: "Survey ranking" } },
      { text: "Oiled Up / Preggo Mode", points: 20, stats: { detail: "Survey ranking" } },
      { text: "Blankers / Personna", points: 15, stats: { detail: "Survey ranking" } },
      { text: "Twitch / Streaming", points: 12, stats: { detail: "Survey ranking" } },
      { text: "OCs", points: 9, stats: { detail: "Survey ranking" } },
      { text: "A streamer's name", points: 6, stats: { detail: "Survey ranking" } },
      { text: "Community", points: 5, stats: { detail: "Survey ranking" } },
      { text: "Story Mode / Masterpiece", points: 3, stats: { detail: "Survey ranking" } },
    ],
  },
  {
    text: "Name one of the 8 streamers with the most archived drawings on Garticverse.",
    answers: [
      { text: "RottenAppleee", points: 30, stats: { value: 4478, unit: "drawings", source: "Garticverse" } },
      { text: "DriftingSparkk", points: 20, stats: { value: 3905, unit: "drawings", source: "Garticverse" } },
      { text: "ChefRossi", points: 15, stats: { value: 3094, unit: "drawings", source: "Garticverse" } },
      { text: "Sen_927", points: 12, stats: { value: 1974, unit: "drawings", source: "Garticverse" } },
      { text: "upreal_", points: 9, stats: { value: 1155, unit: "drawings", source: "Garticverse" } },
      { text: "Fubuki_i_", points: 6, stats: { value: 633, unit: "drawings", source: "Garticverse" } },
      { text: "PsyloXV", points: 5, stats: { value: 179, unit: "drawings", source: "Garticverse" } },
      { text: "KarutonTTV", points: 3, stats: { value: 162, unit: "drawings", source: "Garticverse" } },
    ],
  },
  {
    text: "Name one of the 8 artists with the most credited drawings on Garticverse.",
    answers: [
      { text: "Lupus_323", points: 30, stats: { value: 395, unit: "drawings", source: "Garticverse" } },
      { text: "DriftingSparkk", points: 20, stats: { value: 305, unit: "drawings", source: "Garticverse" } },
      { text: "RottenAppleee", points: 15, stats: { value: 209, unit: "drawings", source: "Garticverse" } },
      { text: "artza_th", points: 12, stats: { value: 194, unit: "drawings", source: "Garticverse" } },
      { text: "ChefRossi", points: 7, stats: { value: 188, unit: "drawings", source: "Garticverse" } },
      { text: "mebei_", points: 7, stats: { value: 188, unit: "drawings", source: "Garticverse" } },
      { text: "TeriyakiLinn", points: 6, stats: { value: 181, unit: "drawings", source: "Garticverse" } },
      { text: "dirtyrat_666", points: 3, stats: { value: 180, unit: "drawings", source: "Garticverse" } },
    ],
  },
  {
    text: "Name one of Upreal's 8 favorite OCs.",
    answers: [
      { text: "Beanie", points: 30, stats: { detail: "#1 · Upreal's personal ranking" } },
      { text: "Gary", points: 20, stats: { detail: "#2 · Upreal's personal ranking" } },
      { text: "Smore", points: 15, stats: { detail: "#3 · Upreal's personal ranking" } },
      { text: "Mumo", points: 12, stats: { detail: "#4 · Upreal's personal ranking" } },
      { text: "Pepermint", points: 9, stats: { detail: "#5 · Upreal's personal ranking" } },
      { text: "Popcorn", points: 6, stats: { detail: "#6 · Upreal's personal ranking" } },
      { text: "Vasaby", points: 5, stats: { detail: "#7 · Upreal's personal ranking" } },
      { text: "Nikki", points: 3, stats: { detail: "#8 · Upreal's personal ranking" } },
    ],
  },
  {
    text: "Name one of the 8 most active chatters across our five Twitch communities.",
    answers: [
      { text: "paleo_inquisitor", points: 30, stats: { value: 5, unit: "communities", detail: "upreal_ 3,017 · maiberet 342 · chefrossi 801 · natadebarbie 503 · pumgumgum 606", source: "Best Logs · Aug 25–Nov 24, 2026" } },
      { text: "sashykitty", points: 20, stats: { value: 5, unit: "communities", detail: "upreal_ 1,429 · maiberet 167 · chefrossi 222 · natadebarbie 1,076 · pumgumgum 672", source: "Best Logs · Aug 25–Nov 24, 2026" } },
      { text: "cheesynuggynuggy", points: 15, stats: { value: 5, unit: "communities", detail: "upreal_ 98 · maiberet 463 · chefrossi 205 · natadebarbie 730 · pumgumgum 517", source: "Best Logs · Aug 25–Nov 24, 2026" } },
      { text: "rottenappleee", points: 12, stats: { value: 5, unit: "communities", detail: "upreal_ 526 · maiberet 70 · chefrossi 1,369 · natadebarbie 1,058 · pumgumgum 258", source: "Best Logs · Aug 25–Nov 24, 2026" } },
      { text: "maooooooopu", points: 9, stats: { value: 5, unit: "communities", detail: "upreal_ 193 · maiberet 237 · chefrossi 338 · natadebarbie 293 · pumgumgum 257", source: "Best Logs · Aug 25–Nov 24, 2026" } },
      { text: "darling_beanie", points: 6, stats: { value: 5, unit: "communities", detail: "upreal_ 1,125 · maiberet 92 · chefrossi 210 · natadebarbie 435 · pumgumgum 428", source: "Best Logs · Aug 25–Nov 24, 2026" } },
      { text: "dirtyrat_666", points: 5, stats: { value: 5, unit: "communities", detail: "upreal_ 669 · maiberet 87 · chefrossi 1,594 · natadebarbie 804 · pumgumgum 99", source: "Best Logs · Aug 25–Nov 24, 2026" } },
      { text: "4pplee_", points: 3, stats: { value: 5, unit: "communities", detail: "upreal_ 6,248 · maiberet 24 · chefrossi 1,067 · natadebarbie 4,928 · pumgumgum 973", source: "Best Logs · Aug 25–Nov 24, 2026" } },
    ],
  },
  {
    text: "Name something that happens a lot on Upreal's stream.",
    answers: [
      { text: "Oiled Up", points: 30, stats: { detail: "Survey ranking" } },
      { text: "Ragebait", points: 20, stats: { detail: "Survey ranking" } },
      { text: "Marble Race", points: 15, stats: { detail: "Survey ranking" } },
      { text: "Masterpiece", points: 12, stats: { detail: "Survey ranking" } },
      { text: "Swearing", points: 9, stats: { detail: "Survey ranking" } },
      { text: "Ads", points: 6, stats: { detail: "Survey ranking" } },
      { text: "Nothing", points: 5, stats: { detail: "Survey ranking" } },
      { text: "Upreal being stupid", points: 3, stats: { detail: "Survey ranking" } },
    ],
  },
  {
    text: "Name one of the 8 Twitch streamers Upreal watches the most.",
    answers: [
      { text: "RottenAppleee", points: 30, stats: { value: 3342, unit: "minutes watched", source: "Twitch data export" } },
      { text: "Maiberet", points: 20, stats: { value: 2467, unit: "minutes watched", source: "Twitch data export" } },
      { text: "SillyV", points: 15, stats: { value: 2261, unit: "minutes watched", source: "Twitch data export" } },
      { text: "NataDeBarbie", points: 12, stats: { value: 2009, unit: "minutes watched", source: "Twitch data export" } },
      { text: "Pokkilou", points: 9, stats: { value: 1538, unit: "minutes watched", source: "Twitch data export" } },
      { text: "ChefRossi", points: 6, stats: { value: 1492, unit: "minutes watched", source: "Twitch data export" } },
      { text: "Vas_da_vasaby5", points: 5, stats: { value: 1415, unit: "minutes watched", source: "Twitch data export" } },
      { text: "PJisOnTwitch", points: 3, stats: { value: 1210, unit: "minutes watched", source: "Twitch data export" } },
    ],
  },
];

export function anniversarySetup(players = demoSetup().players): Setup {
  return { players, questions: structuredClone(questions), demo: false };
}

export function upgradeAnniversaryDemo(game: Game): Game {
  if (!game.demo || game.phase !== "idle") return game;
  const candidate = upgradeDemo(game);
  const sample = demoSetup().questions;
  const untouched = candidate.questions.length === sample.length && candidate.questions.every((question, i) =>
    question.text === sample[i].text && question.answers.length === sample[i].answers.length &&
    question.answers.every((answer, j) =>
      answer.text === sample[i].answers[j].text && answer.points === sample[i].answers[j].points));
  return untouched ? { ...game, ...anniversarySetup(game.players) } : game;
}

export function addAnniversaryStats(game: Game): Game {
  let changed = false;
  const enriched = game.questions.map(question => {
    const original = questions.find(candidate => candidate.text === question.text);
    if (!original) return question;
    const answers = question.answers.map(answer => {
      if (answer.stats !== undefined) return answer;
      const match = original.answers.find(candidate =>
        candidate.text === answer.text && candidate.points === answer.points);
      if (!match?.stats) return answer;
      changed = true;
      return { ...answer, stats: { ...match.stats } };
    });
    return { ...question, answers };
  });
  return changed ? { ...game, questions: enriched } : game;
}


const previousQ12 = [['Maiberet', 30], ['NataDeBarbie', 20], ['RottenAppleee', 15], ['ChefRossi', 12], ['Zomblen', 9], ['SillyV', 6], ['Pokkilou', 5], ['Pumgumgum', 3]];

export function upgradeTwitchQuestion(game: Game): Game {
  if (game.phase !== "idle") return game;
  const old = game.questions[11];
  const current = questions[11];
  if (!old?.provisional || old.text !== current.text || old.answers.length !== previousQ12.length ||
    !old.answers.every((answer, i) => answer.text === previousQ12[i][0] &&
      answer.points === previousQ12[i][1] && (answer.stats === undefined ||
        (answer.stats?.detail === "Estimated personal ranking" && Object.keys(answer.stats).length === 1)))) return game;
  const updated = [...game.questions];
  updated[11] = structuredClone(current);
  return { ...game, questions: updated };
}
