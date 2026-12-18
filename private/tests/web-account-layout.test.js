import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('account and homepage actions have named, independent flex/grid containers',()=>{
 const jsx=(read('src/App.jsx')+read('src/components/SiteHeader.jsx')+read('src/components/SiteFooter.jsx')+read('src/pages/Home.jsx')+read('src/pages/InfoPages.jsx')+read('src/account/AccountDashboard.jsx'));
 assert.match(jsx,/className="home-account-actions"/);
 assert.match(jsx,/className="home-account-recovery pup-link-button"/);
 assert.match(jsx,/className="account-management-actions"/);
 assert.match(jsx,/className="portal-card account-management-card"/);
 const css=read('src/styles/shared/account.css');
 assert.match(css,/\.home-account-actions\s*\{/);
 assert.match(css,/\.account-management-actions\s*\{/);
 assert.doesNotMatch(css,/\.account-content \.portal-card \.small-action\s*\{/);
});

test('account dashboard imports the shared accountRole helper it renders',()=>{
 const dashboard=read('src/account/AccountDashboard.jsx');
 assert.match(dashboard,/import \{accountRole\} from "\.\.\/lib\/accountRole\.js";/);
 assert.match(dashboard,/accountRole\(profile\.guildRole\)/);
 assert.match(read('src/lib/accountRole.js'),/export const accountRole=/);
 assert.doesNotMatch(read('src/pages/Home.jsx'),/const accountRole=/);
});
