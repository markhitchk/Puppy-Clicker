import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";

// Mark's rule: UI icons are Font Awesome Solid (fas fa-*), never emoji
// glyphs. The password Show/Hide eye was the reported example; this
// guard keeps every JSX surface emoji-free so icons cannot drift back.
// Allowed exceptions, by design:
// - per-puppy identity emoji data (portrait badge, gacha reveal name,
//   roster fallback fields) — puppy data, not generic UI icons;
// - browser tab titles (document.title) — FA cannot render there;
// - canvas-drawn snowflakes in Christmas2026 (drawn snow, not icons);
// - playing-card suit notation in blackjack (FA free solid has no
//   spade/club suit icons);
// - copied plain-text patch notes.
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const EMOJI=/[\u{1F000}-\u{1FAFF}\u2600-\u27BF\u2B00-\u2BFF]/u;
const ALLOW=/puppy\.emoji|selected\?\.emoji|emoji:(legacy|details)|document\.title|snowflakeGlyphs|suit===|Patch Notes \(|puppy-clicker\.vercel\.app 🐾|slot_|const idle=/;

function jsxFiles(dir){
 const out=[];
 for(const entry of readdirSync(new URL("../"+dir,import.meta.url),{withFileTypes:true})){
  const path=dir+"/"+entry.name;
  if(entry.isDirectory()){if(path!=="src/app"&&path!=="src/native/assets")out.push(...jsxFiles(path));}
  else if(entry.name.endsWith(".jsx"))out.push(path);
 }
 return out;
}

test("password Show/Hide uses fas fa-eye / fa-eye-slash",()=>{
 const source=read("src/account/PasswordField.jsx");
 assert.match(source,/fa-eye-slash/);
 assert.match(source,/fa-eye"/);
 assert.doesNotMatch(source,/👁|🙈/);
});

test("no emoji UI icons remain in JSX surfaces",()=>{
 const offenders=[];
 for(const path of jsxFiles("src")){
  read(path).split("\n").forEach((line,i)=>{
   if(EMOJI.test(line)&&!ALLOW.test(line))offenders.push(path+":"+(i+1)+" "+line.trim().slice(0,120));
  });
 }
 assert.deepEqual(offenders,[],"emoji icons found:\n"+offenders.join("\n"));
});

test("emoji catalog data maps to registered FA icons",()=>{
 const map=read("src/components/emojiFaIcons.js");
 const registry=read("src/native/src/components/GameIcon.jsx");
 const keys=new Set([...registry.matchAll(/"(fa-[a-z0-9-]+)":fa[A-Z]/g)].map(m=>m[1]));
 for(const m of map.matchAll(/:"(fa-[a-z0-9-]+)"/g))
  assert.ok(keys.has(m[1]),"emojiFaIcons maps to unregistered "+m[1]);
});
