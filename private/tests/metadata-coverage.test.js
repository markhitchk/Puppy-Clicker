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

test('every shared route serves the full metadata set exactly once',async()=>{
 for(const path of ['/','/u/harleytg','/invite/system','/account','/play']){
  const r=await serve(path);
  assert.equal(r.status,200,path);
  for(const needle of [
   'name="description"','name="robots"','rel="canonical"',
   'property="og:type"','property="og:site_name"','property="og:title"',
   'property="og:description"','property="og:url"','property="og:image"',
   'property="og:image:secure_url"','property="og:image:type"',
   'property="og:image:width" content="1200"','property="og:image:height" content="630"',
   'property="og:image:alt"','name="twitter:card" content="summary_large_image"',
   'name="twitter:title"','name="twitter:description"','name="twitter:image"',
   'name="twitter:image:alt"','/assets/share/site-v1.png',
  ])assert.ok(r.body.includes(needle),path+' missing '+needle);
  assert.equal((r.body.match(/rel="canonical"/g)||[]).length,1,path+' canonical count');
 }
});

test('link-preview crawlers bypass the VPN gate on GET pages only',async()=>{
 const before=globalThis.fetch;
 const prevKey=process.env.SUPABASE_SECRET_KEY,prevUrl=process.env.SUPABASE_URL;
 process.env.SUPABASE_SECRET_KEY='test-secret';
 process.env.SUPABASE_URL='https://example.supabase.co';
 let gateCalls=0;
 globalThis.fetch=async input=>{
  const u=String(input);
  if(u.includes('pup_vpn_cache_get')){gateCalls++;return Response.json([{detected:true}]);}
  if(u.includes('proxycheck')){gateCalls++;return new Response('no',{status:500});}
  if(u.includes('/rest/v1/'))return Response.json([]);
  return new Response(html,{headers:{'content-type':'text/html'}});
 };
 const req=(path,ua,ip,method='GET')=>middleware(new Request(
  'https://puppy-clicker.vercel.app'+path,
  {method,headers:{'user-agent':ua,'x-forwarded-for':ip}}));
 try{
  // Detected datacenter IP + Discordbot: fast 200 with full metadata,
  // and the gate is never even consulted.
  for(const [i,ua] of ['Discordbot/2.0','Twitterbot/1.0','facebookexternalhit/1.1',
   'Slackbot-LinkExpanding 1.0','TelegramBot (like TwitterBot)','WhatsApp/2.0',
   'LinkedInBot/1.0','Googlebot/2.1','bingbot/2.0'].entries()){
   gateCalls=0;
   const r=await req('/play',ua,'203.0.113.'+(10+i));
   assert.equal(r.status,200,ua);
   assert.equal(gateCalls,0,ua+' must not consult the VPN gate');
   assert.match(await r.text(),/property="og:title"/,ua);
  }
  // Same detected IP, human browser: still blocked.
  const human=await req('/play','Mozilla/5.0 (Windows NT 10.0) Chrome/120','203.0.113.50');
  assert.equal(human.status,403,'human on detected IP stays blocked');
  // Crawler UA does not open APIs or non-GET page requests.
  const api=await req('/api/profile','Discordbot/2.0','203.0.113.51');
  assert.equal(api.status,403,'crawler UA must not bypass API gate');
  assert.match(await api.text(),/VPN_BLOCKED/);
  const post=await req('/play','Discordbot/2.0','203.0.113.52','POST');
  assert.equal(post.status,403,'crawler UA must not bypass non-GET gate');
 }finally{
  globalThis.fetch=before;
  if(prevKey===undefined)delete process.env.SUPABASE_SECRET_KEY;else process.env.SUPABASE_SECRET_KEY=prevKey;
  if(prevUrl===undefined)delete process.env.SUPABASE_URL;else process.env.SUPABASE_URL=prevUrl;
 }
});
