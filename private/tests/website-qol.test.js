import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('content navigation keeps anchor semantics while buttonifying textual links',()=>{
 const buttons=read('src/styles/shared/buttons.css');
 assert.match(buttons,/\.site-frame a\[href\]/);
 assert.match(buttons,/\.site-footer a/);
 assert.match(buttons,/\.meet-puppy-link/);
 assert.match(buttons,/a:has\(img\)/);
 assert.match(buttons,/focus-visible/);
 assert.match(buttons,/prefers-reduced-motion:reduce/);
});

test('browser settings has category search, shortcuts, undo and six independently hideable panels',()=>{
 const settings=read('src/pages/BrowserSettings.jsx');
 const styles=read('src/styles/shared/settings.css');
 assert.match(settings,/id="browser-settings-search" type="search"/);
 assert.match(settings,/aria-label="Jump to settings"/);
 assert.match(settings,/Undo last change/);
 assert.match(settings,/saveWebPreferences\(undoPrefs\)/);
 assert.equal((settings.match(/hidden=\{!matches\(categoryKeywords\[/g)||[]).length,6);
 assert.match(settings,/role="status"/);
 assert.match(styles,/\.browser-settings-panel\[hidden\]\{display:none!important\}/);
 assert.match(styles,/\.browser-settings-shortcuts/);
});

test('winter theme is one global browser setting, not an event-panel toggle',()=>{
 const settings=read('src/pages/BrowserSettings.jsx');
 const christmas=read('src/pages/Christmas2026.jsx');
 const advent=read('src/game/web/WebAdventCalendar.jsx');
 const app=(read('src/App.jsx')+read('src/components/SiteHeader.jsx')+read('src/components/SiteFooter.jsx')+read('src/pages/Home.jsx')+read('src/pages/InfoPages.jsx')+read('src/account/AccountDashboard.jsx'));
 const preferences=read('src/game/web/preferences.js');
 assert.match(settings,/ariaLabel="Winter theme"/);
 assert.match(settings,/checked=\{prefs\.winterSnow\}/);
 assert.match(settings,/updateWebPreference\(prefs,'seasonalTheme',value\?'winter':'default'\)/);
 assert.match(settings,/updateWebPreference\(next,'winterSnow',value\)/);
 assert.match(settings,/Global website setting\. Turn snow on or off sitewide\./);
 assert.match(preferences,/winterSnow:true/);
 assert.match(app,/const christmasDecorOn=!\/\^\\\/creator\(\?:\\\/|\$\)\/\.test\(path\)&&winterEnabled\(eventSettings\)&&winterSnow;/);
 assert.match(app,/\{winterGate&&page!=="play"&&<WinterSnow\/>\}/);
 assert.doesNotMatch(christmas,/return <><WinterSnow\/>/);
 assert.doesNotMatch(christmas,/Enable winter theme|Winter theme enabled|showTheme/);
 assert.doesNotMatch(advent,/Enable winter theme|Disable winter theme|showTheme|pup-advent-theme/);
});

test('footer maintains logo-only navigation with accessible brand dialogs',()=>{
 const home=(read('src/App.jsx')+read('src/components/SiteHeader.jsx')+read('src/components/SiteFooter.jsx')+read('src/pages/Home.jsx')+read('src/pages/InfoPages.jsx')+read('src/account/AccountDashboard.jsx'));
 const footer=home.slice(home.indexOf('<footer className="site-footer"'),home.indexOf('</footer>',home.indexOf('<footer className="site-footer"')));
 assert.match(footer,/site-footer-logo-link/);
 assert.equal((footer.match(/<button\b/g)||[]).length,2,'only brandmark and modal close controls');
 assert.match(footer,/FOOTER_BRANDS\.map/);
 assert.match(footer,/aria-haspopup="dialog"/);
 assert.match(footer,/<dialog\b/);
 assert.match(footer,/site-footer-logo-close/);
});
