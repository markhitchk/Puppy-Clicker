import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
import sharp from "sharp";
import {PUPPY_FRAME,LOGO_FRAME,logoPositionForPuppy} from "../scripts/build-share-previews.mjs";
import {shareCardPath,SHARE_CARD_WIDTH,SHARE_CARD_HEIGHT} from "../src/lib/puppyShareCard.js";
import roster from "../src/data/roster.js";
import {puppyAssetId} from "../src/lib/puppyLinks.js";
import {applyPuppySharePreview,getPuppySharePreview} from "../src/lib/puppySharePreview.js";
import middleware,{config} from "../../middleware.js";

const html=readFileSync(new URL("../../index.html",import.meta.url),"utf8");

test("Aurora social link uses actual roster name, description and artwork",()=>{
 const puppy=getPuppySharePreview("?pup=v1_aurora");
 assert.equal(puppy.name,"Aurora");
 assert.equal(puppy.id,"aurora");
 assert.match(puppy.title,/Aurora.*Puppy Clicker/);
 assert.match(puppy.description,/Aurora-purple and teal fur glow/);
 assert.match(puppy.description,/V1 puppy/);
 assert.equal(puppy.url,"https://puppy-clicker.vercel.app/pupdex?pup=v1_aurora");
 assert.equal(puppy.image,"https://puppy-clicker.vercel.app/assets/share/v1_aurora-v4.png");
});


test("social card gives puppy most of the frame and keeps logo small in bottom left",()=>{
 assert.ok(PUPPY_FRAME.width>=950);
 assert.ok(PUPPY_FRAME.height>=590);
 assert.ok(PUPPY_FRAME.left+PUPPY_FRAME.width<=SHARE_CARD_WIDTH);
 assert.ok(PUPPY_FRAME.top+PUPPY_FRAME.height<=SHARE_CARD_HEIGHT);
 assert.ok(LOGO_FRAME.size<=130);
 assert.ok(LOGO_FRAME.minLeft>=12);
 assert.ok(LOGO_FRAME.top>=SHARE_CARD_HEIGHT-160);
 assert.ok(LOGO_FRAME.gap>=10);
});

test("small logo moves directly beside the visible lower-left puppy silhouette",async()=>{
 const art=await sharp({
  create:{width:PUPPY_FRAME.width,height:PUPPY_FRAME.height,channels:4,
   background:{r:0,g:0,b:0,alpha:0}}
 }).composite([{input:{
  create:{width:175,height:150,channels:4,background:{r:255,g:255,b:255,alpha:1}}
 },left:400,top:460}]).png().toBuffer();
 const pos=await logoPositionForPuppy(art);
 const visibleLeft=PUPPY_FRAME.left+400;
 assert.equal(pos.top,LOGO_FRAME.top);
 assert.equal(pos.left+LOGO_FRAME.size+LOGO_FRAME.gap,visibleLeft);
 assert.ok(pos.left>24,"Logo should move closer than its former far-left position");
});

test("every roster puppy has a generated share card made from its artwork",async()=>{
 for(const puppy of roster){
  const preview=getPuppySharePreview("?pup="+encodeURIComponent(puppyAssetId(puppy)));
  assert.ok(preview,"Missing preview for "+puppy.id);
  assert.ok(existsSync(new URL("../../public"+puppy.image,import.meta.url)),"Missing original puppy art for "+puppy.id);
  assert.equal(preview.image,"https://puppy-clicker.vercel.app"+shareCardPath(puppy),puppy.id);
  const card=new URL("../../public"+shareCardPath(puppy),import.meta.url);
  assert.ok(existsSync(card),"Missing generated OG image for "+puppy.id);
  const image=sharp(new URL(card).pathname);
  const meta=await image.metadata();
  assert.equal(meta.format,"png",puppy.id);
  assert.equal(meta.width,SHARE_CARD_WIDTH);
  assert.equal(meta.height,SHARE_CARD_HEIGHT);
  assert.equal(meta.channels,4,"Social card must retain alpha");
  assert.equal(meta.hasAlpha,true,"Transparent PNG expected");
  const corner=await sharp(new URL(card).pathname).extract({left:0,top:0,width:1,height:1}).raw().toBuffer();
  assert.equal(corner[3],0,"Preview must have a transparent background");
  const body=await sharp(new URL(card).pathname).stats();
  assert.ok(body.channels[3].max>0,"Preview must contain visible logo and puppy artwork");
 }
});

test("other puppy links use their own metadata and accept legacy link forms",()=>{
 assert.equal(getPuppySharePreview("?pup=v2_frost").name,"Frost");
 assert.equal(getPuppySharePreview("?pup=v2_rory").name,"Rory");
 assert.equal(getPuppySharePreview("?pup=v1_aurora.png").name,"Aurora");
 assert.equal(getPuppySharePreview("?asset=v1_aurora").name,"Aurora");
 assert.equal(getPuppySharePreview("?=v1_aurora").name,"Aurora");
 assert.equal(getPuppySharePreview("?v1_aurora").name,"Aurora");
 assert.equal(getPuppySharePreview("?pup=not_a_puppy"),null);
 assert.equal(getPuppySharePreview("?utm_source=discord"),null);
 assert.equal(getPuppySharePreview("?pup="+("x".repeat(500))),null);
});

test("static HTML gets Open Graph, Twitter, canonical and SEO metadata for a puppy",()=>{
 const preview=getPuppySharePreview("?pup=v1_aurora");
 const result=applyPuppySharePreview(html,preview);
 assert.match(result,/<title>🌌 Aurora \| Puppy Clicker<\/title>/);
 assert.match(result,/<meta property="og:title" content="🌌 Aurora \| Puppy Clicker"/);
 assert.match(result,/<meta property="og:description" content="Aurora-purple and teal fur glow/);
 assert.match(result,/<meta property="og:url" content="https:\/\/puppy-clicker\.vercel\.app\/pupdex\?pup=v1_aurora"/);
 assert.match(result,/<meta property="og:image" content="https:\/\/puppy-clicker\.vercel\.app\/assets\/share\/v1_aurora-v4\.png"/);
 assert.match(result,/<meta property="og:image:type" content="image\/png"/);
 assert.match(result,/<meta property="og:image:width" content="1200"/);
 assert.match(result,/<meta property="og:image:height" content="630"/);
 assert.match(result,/<meta name="twitter:card" content="summary_large_image"/);
 assert.match(result,/<meta name="twitter:image" content="https:\/\/puppy-clicker\.vercel\.app\/assets\/share\/v1_aurora-v4\.png"/);
 assert.match(result,/<link rel="canonical" href="https:\/\/puppy-clicker\.vercel\.app\/pupdex\?pup=v1_aurora"/);
 assert.match(result,/script type="module" src="\/private\/src\/main\.jsx"/);
 assert.equal((result.match(/<meta property="og:title"/g)||[]).length,1);
 assert.equal(applyPuppySharePreview(html,null),html);
});

test("middleware serves preview metadata in HTML to all user agents",async()=>{
 assert.ok(config.matcher.some(m=>m.includes("(?!assets/")),"middleware runs on page routes");
 const before=globalThis.fetch;
 let fetched=null;
 globalThis.fetch=async input=>{
  if(String(input).endsWith("/pup_rarity_public"))return Response.json([{puppy_id:"aurora",published:true}]);
  fetched=String(input);
  return new Response(html,{headers:{"content-type":"text/html"}});
 };
 try{
  const response=await middleware(new Request("https://puppy-clicker.vercel.app/pupdex?pup=v1_aurora",{
   headers:{"user-agent":"Discordbot/2.0"}
  }));
  assert.equal(response.status,200);
  assert.match(response.headers.get("content-type"),/text\/html/);
  assert.equal(fetched,"https://puppy-clicker.vercel.app/index.html");
  const body=await response.text();
  assert.match(body,/og:title" content="🌌 Aurora \| Puppy Clicker"/);
  assert.match(body,/og:image" content="https:\/\/puppy-clicker\.vercel\.app\/assets\/share\/v1_aurora-v4\.png"/);
  const generic=await middleware(new Request("https://puppy-clicker.vercel.app/pupdex"));
  // Plain /pupdex now gets its own page metadata (per-page metadata for every route).
  const genericBody=await generic.text();
  assert.match(genericBody,/og:title" content="PupDex 🐾 \| Puppy Clicker"/);
  assert.doesNotMatch(genericBody,/og:title" content="🌌 Aurora/);
  const head=await middleware(new Request("https://puppy-clicker.vercel.app/pupdex?pup=v1_aurora",{method:"HEAD"}));
  assert.equal(await head.text(),"");
 }finally{
  globalThis.fetch=before;
 }
});

test("legacy /puppies puppy detail links redirect permanently to PupDex preserving query",async()=>{
 const response=await middleware(new Request("https://puppy-clicker.vercel.app/puppies?pup=v1_midnight&utm_source=old"));
 assert.equal(response.status,308);
 assert.equal(response.headers.get("location"),"https://puppy-clicker.vercel.app/pupdex?pup=v1_midnight&utm_source=old");
});
