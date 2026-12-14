import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { encode } from "next-auth/jwt";
import sharp from "sharp";

const origin=process.env.GARTICDLE_TEST_ORIGIN;
const secret=process.env.GARTICDLE_TEST_AUTH_SECRET;

test("a valid non-ADMIN submission immediately appears in the catalogue and both daily modes", {skip:!origin||!secret}, async()=>{
  assert.equal(new URL(origin).hostname,"127.0.0.1","Use the isolated fixture server");
  const salt="authjs.session-token";
  const cookie=salt+"="+await encode({secret,salt,token:{twitchUserId:"9000002",name:"Isolated non-ADMIN"}});
  const api=origin+"/api/garticdle";
  const get=path=>fetch(api+path,{headers:{cookie}});
  const submit=body=>fetch(api+"/submit",{method:"POST",headers:{cookie,origin},body});
  assert.equal((await get("/admin")).status,403);
  const name="Activation fixture "+randomUUID();
  const picture=await sharp({create:{width:32,height:32,channels:3,background:"#94a3ff"}}).png().toBuffer();
  const form=new FormData();
  form.set("name",name);
  form.set("creator","Isolated creator");
  for(const key of ["gender","species","hair","eyes","skin","colors","features","accessories"])form.set(key,"Unknown");
  form.set("crop",JSON.stringify({x:0,y:0,ratio:1,zoom:1}));
  form.set("picture",new File([picture],"fixture.png",{type:"image/png"}));
  assert.equal((await submit(form)).status,400);
  form.set("pictureRights","confirmed");
  const submitted=await submit(form);
  assert.equal(submitted.status,201);
  assert.deepEqual(await submitted.json(),{status:"active"});
  assert.equal((await submit(form)).status,409);
  const catalogue=await (await get("/community?q="+encodeURIComponent(name))).json();
  assert.equal(catalogue.matched,1);
  const [created]=catalogue.entries;
  assert.equal(created.active,true);
  for(const mode of ["","/pixel"]){
    const daily=await (await get(mode)).json();
    assert(daily.choices.some(entry=>entry.id===created.id));
  }
});
