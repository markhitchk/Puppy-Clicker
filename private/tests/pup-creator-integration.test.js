import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import sharp from "sharp";
import {deriveTemplate,TEMPLATES} from "../src/creator/pupCreatorMask.js";
import {sanitizeCreatorPackage} from "../../api/_lib/creatorPackage.js";
import {sendCreatorDiscord} from "../../api/_lib/creatorDiscord.js";
import {normalizeCreatorRoster,mergeCreatorRoster} from "../src/creator/creatorRoster.js";
const source=await readFile(new URL("../../public/assets/test/v1_test_crash_dummy.png",import.meta.url));
const cleanPaint=await sharp({create:{width:256,height:256,channels:4,background:{r:0,g:0,b:0,alpha:0}}}).png().toBuffer();
const fixture={format:"puppy-clicker.pup",version:2,generation:"v1",sourceTemplateId:"test_v1_crash_dummy",templateVersion:1,width:256,height:256,name:"Fixture puppy",description:"Integration fixture",layers:[{id:"paint",name:"Paint",visible:true,opacity:1,artwork:"data:image/png;base64,"+cleanPaint.toString("base64")}]};
test("server reconstructs actual 256px PNG and sends Discord attachments without exposing credentials or mentions",async()=>{
 const project=await sanitizeCreatorPackage(fixture,sharp,source);
 const meta=await sharp(Buffer.from(project.artwork.slice(22),"base64")).metadata();
 assert.equal(meta.width,256);assert.equal(meta.height,256);
 assert.equal(project.sourceTemplateId,'creator_v1_clean');assert.equal(project.templateVersion,2);
 const pixels=await sharp(Buffer.from(project.artwork.slice(22),'base64')).ensureAlpha().raw().toBuffer();assert.equal(pixels[(54*256+126)*4+3],0);
 const id="00000000-0000-4000-8000-000000000001";
 const result=await sendCreatorDiscord({id,project,name:"@everyone",username:"@here",generation:"v1"},"https://example.invalid/hook",{transport:async(url,request)=>{
  assert.equal(request.method,"POST");assert.equal(request.redirect,"error");
  const payload=JSON.parse(request.body.get("payload_json"));
  assert.deepEqual(payload.allowed_mentions,{parse:[]});
  assert.equal(payload.embeds[0].image.url,"attachment://preview.png");
  const png=request.body.get("files[0]"),pup=request.body.get("files[1]");
  assert.equal(png.name,"preview.png");assert.equal(pup.name,"creation.pup");
  assert.equal(JSON.parse(await pup.text()).submissionId,id);
  assert.ok((await png.arrayBuffer()).byteLength>0);
  return new Response(JSON.stringify({id:"123456789012345678"}),{status:200});
 }});
 assert.deepEqual(result,{delivery:"delivered",messageId:"123456789012345678"});
});
test("Discord errors never count as delivered",async()=>{
 const row={id:"test",project:{...fixture,artwork:fixture.layers[0].artwork},name:"Test",username:"Test",generation:"v1"};
 for(const [status,expected] of [[429,"failed"],[401,"failed"],[500,"unknown"]]){
  const result=await sendCreatorDiscord(row,"https://example.invalid/hook",{transport:async()=>new Response("",{status})});
  assert.equal(result.delivery,expected);assert.equal(result.messageId,null);
 }
});
test("published roster accepts only valid unique creator IDs and uses controlled artwork URL without ownership grants",()=>{
 const id="v2_creator_"+"a".repeat(24),valid={id,name:"Creator Pup",description:"Example",generation:"v2",image:"https://example.com/tracker",free:true};
 const rows=normalizeCreatorRoster([valid,valid,{...valid,id:"classic"},{...valid,id:"v1_creator_"+"b".repeat(24)}]);
 assert.equal(rows.length,1);assert.equal(rows[0].image,"/api/creator-art?id="+id);assert.equal(rows[0].free,false);assert.equal(rows[0].redeemOnly,true);
 assert.equal(mergeCreatorRoster([{id}],rows).length,1);
});

test("both generated templates use official roster geometry and canonical server rendering",async()=>{
 for(const generation of ['v1','v2']){
  const spec=TEMPLATES[generation];
  const bytes=await readFile(new URL('../../public'+spec.url,import.meta.url));
  const {data,info}=await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  assert.equal(info.width,256);assert.equal(info.height,256);
  const t=deriveTemplate(data,256,256,generation);
  let dark=0,clear=0;
  for(let i=0;i<t.mask.length;i++){
   assert.equal(t.mask[i],data[i*4+3]);
   if(!t.mask[i])clear++;
   if(t.mask[i]>240&&.2126*data[i*4]+.7152*data[i*4+1]+.0722*data[i*4+2]<=50){assert.equal(t.outline[i*4+3],255);dark++;}
  }
  assert.ok(dark>1000);assert.ok(clear>10000);
  const p=await sanitizeCreatorPackage({...fixture,generation,sourceTemplateId:spec.id,templateVersion:3},sharp,bytes);
  assert.equal(p.sourceTemplateId,spec.id);assert.equal(p.templateVersion,3);
  const out=await sharp(Buffer.from(p.artwork.slice(22),'base64')).ensureAlpha().raw().toBuffer();
  for(let i=0;i<t.mask.length;i++)assert.ok(out[i*4+3]<=t.mask[i]);
 }
});

test("non-default PupDex template keeps its exact selected source ID",async()=>{
 const bytes=await readFile(new URL('../../public/assets/creator/roster_v2_biscuit.png',import.meta.url));
 const p=await sanitizeCreatorPackage({...fixture,generation:'v2',sourceTemplateId:'v2_biscuit',templateVersion:4},sharp,bytes);
 assert.equal(p.sourceTemplateId,'v2_biscuit');assert.equal(p.templateVersion,4);
});
