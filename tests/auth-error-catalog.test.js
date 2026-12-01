import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {AUTH_ERRORS as FRONTEND} from '../src/native/web/auth-errors.js';
import {AUTH_ERRORS as FUNCTION} from '../supabase/functions/_shared/auth-errors.ts';

// Literals that look like error codes but are not errors.
const NOT_ERRORS=new Set(['PUP_DISCORD_SIGNUP_SECRET']);

test('frontend and function catalogs are identical',()=>{
 assert.deepEqual(FRONTEND,FUNCTION);
});

test('every error code literal in pup-web-auth is in the catalog',()=>{
 const dir='supabase/functions/pup-web-auth';
 const codes=new Set();
 for(const f of readdirSync(dir)){
  if(!f.endsWith('.ts'))continue;
  const src=readFileSync(dir+'/'+f,'utf8');
  for(const m of src.matchAll(/"((?:PUP|PUPEYE|DISCORD)_[A-Z0-9_]+)"/g)){
   if(!NOT_ERRORS.has(m[1]))codes.add(m[1]);
  }
 }
 assert.ok(codes.size>50,'expected a broad scan, got '+codes.size);
 for(const c of codes)assert.ok(FRONTEND[c],'missing from catalog: '+c);
});

test('every catalog entry is complete',()=>{
 for(const [code,e] of Object.entries(FRONTEND)){
  assert.ok(e.user&&e.user.length>3,code+' user text');
  assert.ok(e.support&&e.support.length>3,code+' support text');
  assert.ok(['user','account','server'].includes(e.category),code+' category');
 }
});
