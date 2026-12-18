import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

// Mark's rule: button icons never glue to their label. JSX trims the
// space in <i className="fas fa-users"/> Users, so every flex button
// variant must carry its own gap. Variants that inherit gap from a
// base class (.cta, .pup-link-button) are covered by the base rule.
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const rule=(css,selector)=>{
 const at=css.indexOf(selector);
 assert.notEqual(at,-1,`missing selector ${selector}`);
 return css.slice(at,css.indexOf("}",at));
};

test("shared button bases space icon from text",()=>{
 const css=read("src/styles/shared/buttons.css");
 assert.match(rule(css,".cta{"),/gap:8px/);
 assert.match(rule(css,".small-action{display:inline-flex"),/gap:8px/);
 assert.match(rule(css,".cyber-button{"),/gap:8px/);
 assert.match(rule(css,".pup-link-button{"),/gap:8px/);
 // Textual-link button rule (the :not(:where(...)) block).
 assert.match(css,/display:inline-flex;align-items:center;justify-content:center;gap:8px;\n min-height:40px/);
});

test("admin tiles and table/modal buttons space icon from text",()=>{
 const css=read("src/styles/shared/admin.css");
 assert.match(rule(css,".pup-admin-tabs button, .pup-admin-tabs a.pup-admin-link{"),/gap:8px/);
 assert.match(rule(css,".pup-admin-table button,.pup-admin-modal button{"),/display:inline-flex[^}]*gap:7px/);
});

test("notice, dialog, account and chip buttons space icon from text",()=>{
 assert.match(rule(read("src/styles/shared/qol.css"),".qol-notice button{"),/display:inline-flex[^}]*gap:8px/);
 assert.match(rule(read("src/styles/shared/qol.css"),".help-jump-chips a{"),/gap:7px/);
 assert.match(read("src/styles/shared/puppy-dialog.css"),/\.meet-detail-secondary,\.meet-detail-primary\{[^}]*gap:8px/);
 const account=read("src/styles/shared/account.css");
 assert.match(rule(account,".pup-banned-actions button,.pup-banned-actions a{"),/gap:8px/);
 assert.match(rule(account,"html .account-auth-text-button{"),/gap:8px/);
 assert.match(rule(read("src/styles/shared/legal.css"),".legal-article a.legal-inline-button{"),/gap:7px/);
 assert.match(rule(read("src/styles/shared/inventory.css"),".pup-inventory-button{"),/gap:8px/);
 assert.match(read("src/styles/shared/privacy.css"),/privacy-cookie-action\)\{[^}]*gap:8px/);
 assert.match(read("src/styles/desktop/navigation.css"),/\.desktop-site-links>a\{[^}]*gap:7px/);
 assert.match(read("src/styles/desktop/pupdex.css"),/\.meet-puppy-filters button \{[^}]*gap: 7px/);
});

test("game NeonButton lays icon and label out in a row with gap",()=>{
 const source=read("src/game/src/components/NeonButton.jsx");
 assert.match(source,/base:\{[^}]*flexDirection:'row'[^}]*gap:8\}/);
});
