import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";

// Mark (2027-01-02): credentials are Paw ID Username / Paw ID Password
// on both sites. No user-visible "Pup Username", "Cat Username",
// "Pup Password" or "Cat Password" may remain in shipped source.
// Internal identifiers (CSS classes like pup-password-field, error
// codes, storage keys) are not labels and stay unchanged.
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
function sources(dir){
 const out=[];
 for(const entry of readdirSync(new URL("../"+dir,import.meta.url),{withFileTypes:true})){
  const path=dir+"/"+entry.name;
  if(entry.isDirectory())out.push(...sources(path));
  else if(/\.(js|jsx)$/.test(entry.name))out.push(path);
 }
 return out;
}
test("no Pup/Cat Username or Password copy remains",()=>{
 const offenders=[];
 for(const path of sources("src")){
  const text=read(path);
  if(/\b(Pup|Cat) (username|password)\b/i.test(text))offenders.push(path);
 }
 assert.deepEqual(offenders,[]);
});
test("sign-in and register labels read Paw ID Username / Paw ID Password",()=>{
 const gate=read("src/game/web/AccountGate.jsx");
 assert.match(gate,/>Paw ID Username<\/label>/);
 assert.match(gate,/>Paw ID Password<\/label>/);
 const register=read("src/account/WebRegister.jsx");
 assert.match(register,/>Paw ID Username<\/label>/);
 assert.match(register,/>Paw ID Password<\/label>/);
});
