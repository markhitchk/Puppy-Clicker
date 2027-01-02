import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=(p)=>readFileSync(new URL("../../"+p,import.meta.url),"utf8");
test("every error screen has a real error puppy, no placeholder",()=>{
 for(const name of ["lost-puppy","guard-puppy","crash-puppy","sleepy-puppy","key-puppy","stern-puppy","oops-puppy","waiting-puppy"]){
  const svg=read(`assets/errors/${name}.svg`);
  assert.match(svg,/data:image\/png;base64,/,name);
  assert.doesNotMatch(svg,/PLACEHOLDER/i,name);
 }
 const page=read("private/src/pages/WebErrorPage.jsx");
 // Status -> puppy: 404 lost, 403 guard, 503/502 sleepy, 401 key,
 // 500/400 oops, 408/409/429/504 waiting.
 for(const [code,name] of [[400,"oops-puppy"],[401,"key-puppy"],[403,"guard-puppy"],[404,"lost-puppy"],[408,"waiting-puppy"],[409,"waiting-puppy"],[429,"waiting-puppy"],[500,"oops-puppy"],[502,"sleepy-puppy"],[503,"sleepy-puppy"],[504,"waiting-puppy"]])
  assert.match(page,new RegExp(code+':\\["'+name+'"'),String(code)+" "+name);
 assert.doesNotMatch(page,/lost-puppy\.webp/);
 assert.match(read("private/src/lib/restrictedArea.js"),/guard-puppy\.svg/);
 assert.doesNotMatch(read("private/src/lib/restrictedArea.js"),/lost-puppy\.webp/);
 assert.match(read("private/src/components/CrashBoundary.jsx"),/crash-puppy\.svg/);
 assert.match(read("private/src/account/PupAccountBanned.jsx"),/stern-puppy\.svg/);
 assert.match(read("private/scripts/gen-roster.mjs"),/"errors"/);
});
