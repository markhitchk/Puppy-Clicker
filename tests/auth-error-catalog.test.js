import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {AUTH_ERRORS as FRONTEND} from '../src/native/web/auth-errors.js';
import {AUTH_ERRORS as FUNCTION} from '../supabase/functions/_shared/auth-errors.ts';

// Literals that look like error codes but are not errors: secret names and
// a dynamically-suffixed code prefix.
const NOT_ERRORS=new Set(['PUP_DISCORD_SIGNUP_SECRET','PUPEYE_CASINO_SEED',
 'UNSAFE_SAVED_COUNTER_']);

function tsFiles(dir){
 const out=[];
 for(const e of readdirSync(dir,{withFileTypes:true})){
  const p=join(dir,e.name);
  if(e.isDirectory())out.push(...tsFiles(p));
  else if(e.name.endsWith('.ts'))out.push(p);
 }
 return out;
}

test('frontend and function catalogs are identical',()=>{
 assert.deepEqual(FRONTEND,FUNCTION);
});

test('every error code thrown by any Edge Function is in the catalog',()=>{
 const codes=new Set();
 for(const f of tsFiles('supabase/functions')){
  const src=readFileSync(f,'utf8');
  for(const m of src.matchAll(/(?:error|code):\s*"([A-Z][A-Z0-9_]{2,})"/g))codes.add(m[1]);
  for(const m of src.matchAll(/(?:Error|PublicError|CrossPlayError|HttpError)\(\s*(?:\d+\s*,\s*)?"([A-Z][A-Z0-9_]{2,})"/g))codes.add(m[1]);
  for(const m of src.matchAll(/reject\(\s*\d+\s*,\s*"([A-Z][A-Z0-9_]{2,})"/g))codes.add(m[1]);
  for(const m of src.matchAll(/"((?:PUP|PUPEYE|DISCORD|EXCHANGE|CLOUD|RECOVERY|RELAY|SUPPORT)_[A-Z0-9_]+)"/g))codes.add(m[1]);
  for(const m of src.matchAll(/'((?:PUP|PUPEYE|DISCORD|EXCHANGE|CLOUD|RECOVERY|RELAY|SUPPORT)_[A-Z0-9_]+)'/g))codes.add(m[1]);
 }
 for(const c of NOT_ERRORS)codes.delete(c);
 assert.ok(codes.size>120,'expected a broad scan, got '+codes.size);
 for(const c of codes)assert.ok(FRONTEND[c],'missing from catalog: '+c);
});

test('every error code thrown by the web API routes is in the catalog',()=>{
 const codes=new Set();
 const jsFiles=(dir)=>{
  const out=[];
  for(const e of readdirSync(dir,{withFileTypes:true})){
   const p=join(dir,e.name);
   if(e.isDirectory())out.push(...jsFiles(p));
   else if(e.name.endsWith('.js'))out.push(p);
  }
  return out;
 };
 for(const f of jsFiles('api')){
  const src=readFileSync(f,'utf8');
  for(const m of src.matchAll(/(?:PupError|WebPupEyeError|AdminError|ChatError|Failure)\(\s*\d+\s*,\s*["']([A-Z][A-Z0-9_]{2,})["']/g))codes.add(m[1]);
  // Chat codes also arrive via RPC messages validated against allowlists.
  for(const m of src.matchAll(/["'](CHAT_[A-Z0-9_]+)["']/g))codes.add(m[1]);
 }
 assert.ok(codes.size>50,'expected a broad api scan, got '+codes.size);
 for(const c of codes)assert.ok(FRONTEND[c],'missing from catalog: '+c);
});

test('every catalog entry is complete',()=>{
 for(const [code,e] of Object.entries(FRONTEND)){
  assert.ok(e.user&&e.user.length>3,code+' user text');
  assert.ok(e.support&&e.support.length>3,code+' support text');
  assert.ok(['user','account','server'].includes(e.category),code+' category');
 }
});
