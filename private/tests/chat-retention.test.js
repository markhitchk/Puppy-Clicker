import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("community chat cleanup never expires published message bodies",()=>{
 for(const path of ["supabase/community-moderation.sql",
  "supabase/migrations/20261210120000_chat_messages_no_expiry.sql"]){
  const sql=read(path);
  assert.doesNotMatch(sql,/body='\[content expired\]'/,path);
  assert.doesNotMatch(sql,/state in \('published','rejected','removed'\)[^;]*30 days/,path);
  // Held-for-review expiry and report/audit aging stay in place.
  assert.match(sql,/state='pending'[\s\S]*interval '24 hours'/,path);
  assert.match(sql,/delete from puppy_social\.reports where created_at<now\(\)-interval '90 days'/,path);
 }
});
test("privacy policy does not promise 30-day chat expiration",()=>{
 const policy=read("src/legal/privacy-policy.md");
 assert.doesNotMatch(policy,/Community chat message contents are subject to expiration/);
 assert.match(policy,/Published community chat messages do not expire/);
});
