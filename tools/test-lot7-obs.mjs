// Offline contract checks against the prepared copies, no actual network or OBS.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
import {spawnSync} from "node:child_process";
const base=".next/lot7-integrations";
const origin="https://upmandex.com";
const version="/api/upman-art/revision-"+"a".repeat(64)+"?stream=1";
const valid=origin+version;
for(const name of ["upmandex-chat.html","upmandex-gartic-chat.html","upmandex-tts.html"]){
 const html=readFileSync(base+"/chat/"+name,"utf8");
 for(const match of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))if(match[1].trim())new vm.Script(match[1]);
 const start=html.indexOf("function resolveStreamSprite(value)");
 const finish=html.indexOf("\n    }",start);
 assert.ok(start>=0&&finish>start);
 const resolve=vm.runInNewContext("("+html.slice(start,finish+6)+")",{URL,SITE_URL:origin});
 assert.equal(resolve(version),valid);
 assert.equal(resolve("/api/submission-media/fixture?stream=1"),origin+"/api/submission-media/fixture?stream=1");
 assert.equal(resolve("/upmans/normalupman.png"),origin+"/upmans/normalupman.png");
 assert.equal(resolve(version.replace("?stream=1","")),"");
 assert.equal(resolve("https://example.invalid"+version),"");
 assert.equal(resolve(version+"&anything=1"),"");
}
for(const name of ["shared/obs-sprites.js","overlays/upmandex-effects.js"]){
 const checked=spawnSync(process.execPath,["--check",base+"/obs/"+name],{encoding:"utf8"});
 assert.equal(checked.status,0);
}
const brb=readFileSync(base+"/obs/scenes/brb.html","utf8");
for(const match of brb.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))if(match[1].trim())new vm.Script(match[1]);
const brbStart=brb.indexOf("function safeImage(value)"),brbEnd=brb.indexOf("\n      }",brbStart);
const brbFallback=origin+"/upmans/normalupman.png";
const brbSafe=vm.runInNewContext("("+brb.slice(brbStart,brbEnd+8)+")",{URL,SITE_URL:origin,FALLBACK_IMAGE:brbFallback});
assert.equal(brbSafe(version),valid);
assert.equal(brbSafe("https://example.invalid"+version),brbFallback);
const effects=readFileSync(base+"/obs/overlays/upmandex-effects.js","utf8");
const cardStart=effects.indexOf("function cardUpman("),cardEnd=effects.indexOf("\n",cardStart);
const cardImage=vm.runInNewContext("("+effects.slice(cardStart,cardEnd).trim()+")",{
 text:v=>typeof v==="string"?v:"",image:path=>({src:"../assets/upmans/"+path}),document:{createElement:()=>({})},
});
assert.equal(cardImage(version,"fixture").src,valid);
assert.equal(cardImage("/upmans/normalupman.png","fixture").src,brbFallback);
const window={};
const code=readFileSync(base+"/obs/shared/obs-sprites.js","utf8");
vm.runInNewContext(code,{window,URL,AbortSignal,Date,Math,setInterval:()=>0,fetch:async()=>({ok:true,json:async()=>({sprites:[{slug:"new",image:version},{slug:"bad",image:"https://example.invalid"+version}]})})});
await new Promise(resolve=>setImmediate(resolve));
assert.equal(window.UPMANDEX_OBS_SPRITES.choose(0,1),valid);
assert.equal(window.UPMANDEX_OBS_SPRITES.choose(0,1,"new.png"),valid);
for(const name of ["First.cs","check-in.cs"]){
 const script=readFileSync(base+"/streamerbot/"+name,"utf8");
 assert.ok(script.includes(origin+"/api/twitch-achievement-events"));
 assert.ok(!script.includes("vercel.app"));
 assert.ok(script.includes("upmandexStreamBearer"));
 assert.ok(script.includes("redemptionId"));
}
assert.ok(readFileSync(base+"/streamerbot/tts.cs","utf8").includes("upman-art/revision-"));
assert.ok(readFileSync(base+"/streamerbot/chat-identity.cs","utf8").includes('profile["chatCrop"]'));
const drop=readFileSync(base+"/streamerbot/drop.cs","utf8");
assert.ok(drop.includes(origin)&&drop.includes("upman-art/revision-")&&!drop.includes("vercel.app"));
console.log("Lot 7: offline sprite URLs, rejection of invalid URLs, catalogue selection, overlay syntax and existing C# endpoint/payload contracts passed.");
