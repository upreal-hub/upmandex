import type { Metadata } from "next";
import Garticdle from "./v4/Game";

export const metadata: Metadata = { title:"Garticdle · UPMANDEX", description:"Two daily Gartic Phone community OC puzzles." };
export default function GarticdlePage() { return <Garticdle/>; }
