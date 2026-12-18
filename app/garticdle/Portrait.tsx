import { cropImageStyle, portraitUrl } from "@/lib/garticdle-fields";
import type { Choice } from "@/lib/garticdle";
import styles from "./game.module.css";

export default function Portrait({ character,source }: { character?: Choice;source?:string }) {
  return <span aria-hidden="true" className={styles.portrait}>
    {character?.hasPortrait && character.crop
      // eslint-disable-next-line @next/next/no-img-element -- same-origin portrait with a saved freeform crop
      ? <img src={source??portraitUrl(character,"thumb")} loading="lazy" decoding="async" alt="" style={cropImageStyle(character.crop)} />
      : character ? character.name.trim().slice(0,1).toUpperCase() : "?"}
  </span>;
}
