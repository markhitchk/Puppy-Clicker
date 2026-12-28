import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

// Mark (2026-12-27): "I didn't want it in-game I wanted it originally in
// account" — Parental Controls moved to /account; web game Settings keeps
// one link row, Android keeps the full form (no account page in the app).
test('/account has a Parental Controls section with rail link and state subtitle',()=>{
 const dash=read('src/account/AccountDashboard.jsx');
 assert.match(dash,/import ParentalControls,\{parentalSubtitle\} from "\.\/ParentalControls\.jsx"/);
 assert.match(dash,/"account-sessions","parental"\]/);
 assert.match(dash,/<a href="#parental" onClick=\{\(\)=>openSection\("parental"\)\}>/);
 assert.match(dash,/<AccountSection id="parental" icon="fa-child-reaching" title="Parental Controls"/);
 assert.match(dash,/subtitle=\{parentalSubtitle\(profile\.parentalSettings,profile\.parentalPinSet\)\}/);
 assert.match(dash,/<ParentalControls client=\{client\} settings=\{profile\.parentalSettings\} pinSet=\{profile\.parentalPinSet\}/);
});

test('account form: PIN states, all controls, server action, fail-closed unlock',()=>{
 const form=read('src/account/ParentalControls.jsx');
 assert.match(form,/requestPuppyAuth\("parental-settings-update",payload,token\)/);
 assert.match(form,/Create a Parental PIN/);
 assert.match(form,/Enter the Parental PIN/);
 assert.match(form,/Unlock Parental Controls/);
 for(const label of ['Easy Mode for Kids','Treats multiplier','Price discount',
  'No waiting','Hide donation messages','Lock the Casino','Lock Gacha','Change Parental PIN'])
  assert.ok(form.includes(label),label);
 // Unlock only after the server verifies; settings only from the response.
 assert.match(form,/call\(\{pin:pinEntry\}\)\.then\(\(\)=>\{\s*setSessionPin\(pinEntry\);setUnlocked\(true\)/);
 assert.match(form,/const next=normalizeParentalSettings\(result\.parentalSettings\)/);
 assert.match(form,/PARENTAL_PIN_INCORRECT/);
 // PIN never persisted client-side.
 assert.doesNotMatch(form,/localStorage|sessionStorage|setPlayerCache/);
});

test('web game Settings is a link row; native keeps the full form',()=>{
 const settings=read('src/game/src/components/SettingsScreen.jsx');
 assert.match(settings,/web&&parentalSettings\?\[\{group:'ACCOUNT',id:'parental'[^}]*title:'Parental Controls',subtitle:'Manage in your Pup Account'/);
 assert.match(settings,/<a className="cyber-button secondary" href="\/account#parental">Open Parental Controls in your Pup Account<\/a>/);
 assert.match(settings,/!web&&parentalSettings&&onUpdateParentalSettings\?\[\{group:'ACCOUNT',id:'parental'/);
 assert.match(settings,/Create a Parental PIN/);
});

test('pointers go to /account#parental on web',()=>{
 const app=read('src/game/App.jsx');
 assert.match(app,/Platform\.OS==='web'\)window\.location\.assign\('\/account#parental'\)/);
 assert.match(app,/setSettingsFocus\('parental'\)/); // native path kept
 const help=read('src/pages/HelpPage.jsx');
 assert.match(help,/href:"\/account#parental",action:"Open Parental Controls"/);
 const notes=read('src/pages/PatchNotesPage.jsx');
 assert.match(notes,/Parental Controls moved to your Pup Account/);
});

test('parental account CSS is compact with 44px toggle rows',()=>{
 const css=read('src/styles/shared/account.css');
 assert.match(css,/\.parental-toggle\{display:flex;align-items:center;gap:12px;min-height:44px/);
 assert.match(css,/\.parental-choice\{min-height:40px/);
 assert.match(css,/\.parental-choice\.selected\{border-color:#00e5ff/);
});
