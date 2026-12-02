import type { Metadata } from "next";
import Community from "./Community";
export const metadata: Metadata = { title:"Garticdle · UPMANDEX", description:"Two daily Gartic Phone community OC puzzles." };
export default function GarticdlePage() { return <Community view="home"/>; }
