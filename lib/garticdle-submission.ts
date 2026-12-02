import "server-only";
import { fieldKeys, parseClue, parseCrop, type Clues } from "./garticdle-fields";
import { parsePicture } from "./garticdle-store";

export async function readOCForm(form: FormData, active: boolean) {
  const str=(name:string)=>String(form.get(name)??"").trim();
  const name=str("name"),creator=str("creator");
  if (!name || !creator || name.length>80 || creator.length>80) throw new Error("Enter a name and creator (max. 80 characters).");
  const clues:Clues={};
  for (const field of fieldKeys) {
    const value=str(field);
    if(value.length>240)throw new Error("An attribute is too long.");
    const parsed=parseClue(value);
    if(parsed.length)clues[field]=parsed;
  }
  let crop;
  try{crop=parseCrop(JSON.parse(str("crop")||"null"));}catch{throw new Error("Invalid crop.");}
  const picture=await parsePicture(form.get("picture"));
  return {input:{name,creator,active,clues,crop},picture};
}
