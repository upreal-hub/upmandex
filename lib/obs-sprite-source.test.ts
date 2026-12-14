import {test} from "node:test";
import assert from "node:assert/strict";
import {obsSpriteUrl} from "./obs-sprite-source";

test("OBS sprite references are restricted to public sprite formats and matching approved submissions",()=>{
  assert.equal(obsSpriteUrl("/upmans/new-sprite.png",null),"/upmans/new-sprite.png");
  assert.equal(obsSpriteUrl("/api/submission-media/abc123",{id:"abc123",status:"APPROVED"}),"/api/submission-media/abc123?stream=1");
  assert.equal(obsSpriteUrl("/api/submission-media/abc123",{id:"wrong",status:"APPROVED"}),null);
  assert.equal(obsSpriteUrl("/api/submission-media/abc123",{id:"abc123",status:"PENDING"}),null);
  assert.equal(obsSpriteUrl("/api/upman-art/protected.png",null),null);
  assert.equal(obsSpriteUrl("/upmans/garticupman.png",null),null);
  assert.equal(obsSpriteUrl("https://unrelated.vercel.app/upmans/other.png",null),null);
});
