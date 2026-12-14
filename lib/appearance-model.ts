export type AppearanceCrop={size:number;zoom:number;x:number;y:number};
export const defaultAppearanceCrop:AppearanceCrop={size:100,zoom:100,x:50,y:50};
export const appearanceLimits={size:[80,120],zoom:[100,200],x:[0,100],y:[0,100]} as const;
export function validAppearanceCrop(value:unknown):value is AppearanceCrop {
 if(!value||typeof value!=="object"||Array.isArray(value))return false;
 const crop=value as Record<string,unknown>;
 return Object.keys(crop).length===4&&Object.entries(appearanceLimits).every(([key,[min,max]])=>typeof crop[key]==="number"&&Number.isInteger(crop[key])&&Number(crop[key])>=min&&Number(crop[key])<=max);
}
export type AppearanceSlot="questBackground"|"questGlow"|"questTitle";
export type AppearancePrefs={representation:string;questBackground:string|null;questGlow:string|null;questTitle:string|null;chat:AppearanceCrop;card:AppearanceCrop};
export const defaultAppearance:AppearancePrefs={representation:"auto",questBackground:null,questGlow:null,questTitle:null,chat:defaultAppearanceCrop,card:defaultAppearanceCrop};
export type QuestCosmetic={levelId:string;state:"Locked"|"Reward Available"|"Unlocked";background:{id:string;name:string;gradient:string};glow:{id:string;name:string;color:string};title:{id:string;name:string}};
