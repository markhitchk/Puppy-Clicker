import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const home=readFileSync(new URL('../src/pages/Home.jsx',import.meta.url),'utf8');

// Mark, Dec 31: leaving confirmation pop-up on the home cross-game button.
test('home Play Kitty Tap button asks before leaving',()=>{
 assert.match(home,/Leave Puppy Clicker\?/);
 assert.match(home,/You're heading to Kitty Tap \(kittytap\.vercel\.app\)\. Your Paw ID works there too — progress is separate\./);
 assert.match(home,/>Stay here<\/button>/);
 assert.match(home,/Go to Kitty Tap →/);
 // Real href kept on both the hero button and the confirm action.
 assert.equal((home.match(/href="https:\/\/kittytap\.vercel\.app\/"/g)||[]).length,2);
 // Only a plain left-click is intercepted; modified clicks navigate directly.
 assert.match(home,/event\.button!==0\|\|event\.metaKey\|\|event\.ctrlKey\|\|event\.shiftKey\|\|event\.altKey/);
 // Accessible modal: dialog role, labelled, Esc/backdrop close, focus managed.
 assert.match(home,/role="dialog" aria-modal="true" aria-labelledby="leaving-kitty-title"/);
 assert.match(home,/event\.key==="Escape"/);
 assert.match(home,/event\.target===event\.currentTarget/);
 assert.match(home,/stayRef\.current\?\.focus\(\)/);
 assert.match(home,/linkRef\.current\?\.focus\(\)/);
});
