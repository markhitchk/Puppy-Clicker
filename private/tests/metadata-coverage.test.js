import test from 'node:test';
import assert from 'node:assert/strict';
import middleware from '../../middleware.js';
import {pagePreviewFor} from '../src/lib/pageMetadata.js';

const html='<!DOCTYPE html><html><head><title>Puppy Clicker 🐶 | Tap, Collect & Care for Puppies</title><meta name="description" content="home" /></head><body><div id="root"></div></body></html>';

async function serve(path){
 const before=globalThis.fetch;
 globalThis.fetch=async input=>{
  if(String(input).includes('/rest/v1/'))return Response.json([]);
  return new Response(html,{headers:{'content-type':'text/html'}});
 };
 try{
  const response=await middleware(new Request('https://puppy-clicker.vercel.app'+path,{headers:{'user-agent':'Discordbot/2.0'}}));
  if(!response)return {status:'passthrough'};
  const body=await response.text();
  return {status:response.status,title:(body.match(/<title>([^<]*)<\/title>/)||[])[1],robots:response.headers.get('x-robots-tag'),body};
 }finally{globalThis.fetch=before;}
}

test('routes missing from the old metadata list get their own server metadata',async()=>{
 for(const [path,title] of [
  ['/transparency',/^Transparency \| Puppy Clicker$/],
  ['/auth/discord/callback',/^Paw ID Sign-In \| Puppy Clicker$/],
  ['/creator',/^Pup Creator Studio 🎨 \| Puppy Clicker$/],
  ['/creator/v1',/^Pup Creator Studio V1 🎨 \| Puppy Clicker$/],
  ['/creator/v2',/^Pup Creator Studio V2 🎨 \| Puppy Clicker$/],
 ]){
  const r=await serve(path);
  assert.equal(r.status,200,path);
  assert.match(r.title||'',title,path);
 }
 assert.equal((await serve('/auth/discord/callback')).robots,'noindex, follow');
});

test('route aliases get the metadata of the page they open',async()=>{
 for(const [path,title] of [
  ['/signin','Paw ID | Puppy Clicker'],
  ['/login','Paw ID | Puppy Clicker'],
  ['/shop','Store | Puppy Clicker'],
  ['/codes','Redeem a Puppy Code 🎫 | Puppy Clicker'],
  ['/roster','PupDex 🐾 | Puppy Clicker'],
  ['/puppy','PupDex 🐾 | Puppy Clicker'],
 ]){
  const r=await serve(path);
  assert.equal(r.title,title,path);
 }
});

test('unknown routes are real 404s with a noindex Page Not Found preview',async()=>{
 for(const path of ['/definitely-not-a-page','/invite/abc/extra','/404']){
  const r=await serve(path);
  assert.equal(r.status,404,path);
  assert.equal(r.title,'Page Not Found | Puppy Clicker',path);
  assert.equal(r.robots,'noindex, follow',path);
 }
});

test('home keeps its default metadata and files pass through untouched',async()=>{
 const home=await serve('/');
 assert.equal(home.status,200);
 assert.match(home.title,/Tap, Collect &amp; Care for Puppies|Tap, Collect & Care for Puppies/);
 for(const path of ['/.well-known/webauthn','/creator.html']){
  const r=await serve(path);
  assert.equal(r.status,'passthrough',path);
 }
});
