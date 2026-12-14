import assert from "node:assert/strict";
import { test } from "node:test";
import { historicalQuestLevels, previousQuestCatalog, questCatalog, questLevels } from "./quest-catalog";

const expected:Record<string,number[]>={
  collector:[10,25,50,75,100],explorer:[10,50,100,250,500,1000],duplicates:[10,50,100,250,500],
  "repeat-common":[10,25,50,100,250],"repeat-rare":[5,10,25,50,100],"repeat-epic":[3,10,25,50,75],
  "repeat-mythic":[1,5,10,25,50],"repeat-legendary":[1,3,5,10,25],creations:[1,5,10,25,50],submissions:[1,5,10,25,50],
  art:[1,10,25,50,100],ocs:[1,5,10,25,50],check:[1,10,50,100,365],"community-rewards":[1,7,30,100,365],breach:[1,10,50,100,500],
  classic:[1,7,30,100,365],pixel:[1,7,30,100,365],"classic-streak":[3,7,15,30,100],"pixel-streak":[3,7,15,30,100],
};

test("Lot 4 thresholds and all unaffected families match the intended catalogue",()=>{
  for(const f of questCatalog){const old=previousQuestCatalog.find(p=>p.key===f.key)!;assert.deepEqual(f.levels.map(l=>l.target),expected[f.key]??old.levels.map(l=>l.target));}
  assert.equal(questCatalog.length,39);assert.equal(questCatalog.flatMap(f=>f.levels).length,154);
});

test("every V0.6 ID, target, legacy match and reward remains intact",()=>{
  assert.equal(new Set(questLevels.map(l=>l.id)).size,questLevels.length);
  assert.equal(historicalQuestLevels.length,7);
  const approved:Record<string,number>={"collector:3":10,"rarity-common:1":1,"rarity-rare:1":3,"rarity-epic:1":5,"rarity-mythic:1":10,"rarity-legendary:1":10};
  for(const f of previousQuestCatalog)for(const old of f.levels){const found=questLevels.find(l=>l.id===old.id)!;assert.ok(found);assert.deepEqual({...found,historicalOnly:false},{...old,reward:{...old.reward,capsules:approved[old.id]??old.reward.capsules}});}
  assert.equal(questCatalog.flatMap(f=>f.levels).reduce((sum,l)=>sum+l.reward.capsules,0),627);
  for(const f of questCatalog){const old=previousQuestCatalog.find(p=>p.key===f.key)!;const oldTargets=new Map(old.levels.map(l=>[l.target,l.id]));for(const l of f.levels){if(oldTargets.has(l.target))assert.equal(l.id,oldTargets.get(l.target));else assert.ok(Number(l.id.split(":")[1])>old.levels.length);}}
  for(const slot of ["background","glow","title"] as const)assert.equal(new Set(questLevels.map(l=>l.reward[slot].id)).size,questLevels.length);
});
