import {test,expect} from '@playwright/test';

// Existing settings regressions explicitly opt in to saved customization.
// The separate cookie-privacy suite tests the no-consent and reject paths.
test.beforeEach(async({page})=>{
 await page.addInitScript(()=>{
  localStorage.setItem('puppy-clicker:cookie-choice:v1',JSON.stringify({
   version:1,essential:true,functional:true,analytics:false,advertising:false,savedAt:Date.now()
  }));
 });
});

test('guest can open browser settings without logging in and preferences survive a reload',async({page})=>{
 await page.goto('/settings');
 await expect(page.getByRole('heading',{name:'Browser Settings'})).toBeVisible();
 await expect(page.getByRole('heading',{name:'Graphics & performance'})).toBeVisible();
 const reduce=page.getByRole('switch',{name:'Reduced motion'});
 await reduce.check();
 await expect(reduce).toBeChecked();
 const winter=page.getByRole('switch',{name:'❄ Winter theme'});
 await expect(winter).toBeChecked();
 await expect(page.getByTestId('winter-snow')).toBeVisible();
 await winter.uncheck();
 await expect(winter).not.toBeChecked();
 await expect(page.getByTestId('winter-snow')).toHaveCount(0);
 await expect(page.locator('html')).toHaveAttribute('data-puppy-seasonal','default');
 await winter.check();
 await expect(winter).toBeChecked();
 await expect(page.getByTestId('winter-snow')).toBeVisible();
 await expect(page.locator('html')).toHaveAttribute('data-puppy-seasonal','winter');
 await page.reload();
 await expect(page.getByRole('switch',{name:'Reduced motion'})).toBeChecked();
 await expect(page.getByRole('switch',{name:'❄ Winter theme'})).toBeChecked();
 await expect(page.getByTestId('winter-snow')).toBeVisible();
 await expect(page.locator('html')).toHaveAttribute('data-puppy-seasonal','winter');
 await page.getByRole('button',{name:'Reset browser preferences'}).click();
 await page.getByRole('button',{name:'Confirm reset'}).click();
 await expect(page.getByRole('switch',{name:'Reduced motion'})).not.toBeChecked();
});
test('guest demo includes browser-settings link and does not redirect to sign-in',async({page})=>{
 await page.goto('/play?=demo&signedout=1');
 await page.getByRole('link',{name:/Browser settings/i}).last().click();
 await expect(page).toHaveURL(/\/settings$/);
 await expect(page.getByRole('heading',{name:'Browser Settings'})).toBeVisible();
});

test('mobile navigation is compact and settings controls remain reachable',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto('/settings');
 await page.locator('.site-nav-toggle').click();
 const menu=page.locator('.site-header .site-nav.is-open');
 await expect(menu).toBeVisible();
 const direction=await menu.evaluate(node=>getComputedStyle(node).flexDirection);
 expect(direction).toBe('column');
 await expect(menu.locator('.site-nav-play-cta')).toBeVisible();
 const bounds=await menu.boundingBox();
 expect(bounds.height).toBeLessThan(430);
 await page.keyboard.press('Escape');
 await expect(menu).toBeHidden();
 const notification=page.getByRole('switch',{name:'Daily reward reminders'});
 await notification.scrollIntoViewIfNeeded();
 const row=await notification.locator('xpath=..').boundingBox();
 expect(row.height).toBeLessThan(76);
 await notification.uncheck();
 await expect(notification).not.toBeChecked();
});

test('appearance, light mode, accent and puppy mouse cursor update immediately and persist',async({page})=>{
 await page.setViewportSize({width:1440,height:900});
 await page.goto('/settings');
 await page.getByRole('radio',{name:'Light',exact:true}).check();
 await expect(page.locator('html')).toHaveAttribute('data-puppy-theme','light');
 await expect(page.locator('.browser-settings-panel').first()).toHaveCSS('background-color','rgb(255, 255, 255)');
 await page.getByRole('radio',{name:'Purple',exact:true}).check();
 await expect(page.locator('html')).toHaveCSS('--site-accent','#8B5CF6');
 await page.getByRole('radio',{name:'System pointer'}).check();
 await expect(page.locator('html')).toHaveAttribute('data-puppy-cursor','disabled');
 await page.reload();
 await expect(page.getByRole('radio',{name:'Light',exact:true})).toBeChecked();
 await expect(page.getByRole('radio',{name:'Purple',exact:true})).toBeChecked();
 await expect(page.getByRole('radio',{name:'System pointer'})).toBeChecked();
 await expect(page.locator('html')).toHaveAttribute('data-puppy-cursor','disabled');
 await page.goto('/');
 await expect(page.locator('html')).toHaveAttribute('data-puppy-theme','light');
 await expect(page.locator('html')).toHaveCSS('--site-accent','#8B5CF6');
});

test('follow-device theme tracks system changes and reset restores default colors',async({page})=>{
 await page.emulateMedia({colorScheme:'light'});
 await page.goto('/settings');
 await page.getByRole('radio',{name:'Follow device'}).check();
 await expect(page.locator('html')).toHaveAttribute('data-puppy-theme','light');
 await page.emulateMedia({colorScheme:'dark'});
 await expect(page.locator('html')).toHaveAttribute('data-puppy-theme','dark');
 await page.getByRole('button',{name:'Reset browser preferences'}).click();
 await page.getByRole('button',{name:'Confirm reset'}).click();
 await expect(page.locator('html')).toHaveAttribute('data-puppy-theme','dark');
 await expect(page.getByRole('radio',{name:'Puppy Cyan'})).toBeChecked();
});


test('system-like Puppy size and enabled mouse click highlight are defaults',async({page})=>{
 await page.setViewportSize({width:1440,height:900});
 await page.goto('/settings#puppy-pointer-settings');
 const root=page.locator('html');
 await expect(page.getByRole('radio',{name:'Original Puppy pointer'})).toBeChecked();
 await expect(page.getByRole('radio',{name:'Match system size'})).toBeChecked();
 await expect(page.getByRole('switch',{name:'Highlight mouse clicks'})).toBeChecked();
 await expect(root).toHaveAttribute('data-puppy-cursor-size','system');
 await expect(root).toHaveAttribute('data-puppy-pointer-halo','enabled');
 await expect(page.locator('.browser-pointer-preview img').first()).toHaveAttribute('src','/assets/cursors/sizes/puppy_pointer_default_32.svg');
 expect(await page.locator('body').evaluate(node=>getComputedStyle(node).cursor)).toContain('puppy_pointer_default_32.svg');
 await expect(page.locator('#puppy-pointer-size')).toHaveCount(0);
 await expect(page.getByRole('radio',{name:'Classic paw'})).toHaveCount(0);

 // The system pointer itself can still show an accent-colored click halo.
 await page.getByRole('radio',{name:'System pointer'}).check();
 await expect(root).toHaveAttribute('data-puppy-cursor','disabled');
 await expect(root).toHaveAttribute('data-puppy-pointer-halo','enabled');
 await expect(page.locator('#puppy-pointer-size')).toHaveCount(0);
 expect(await page.locator('body').evaluate(node=>getComputedStyle(node).cursor)).not.toContain('puppy_pointer_');
 await page.getByRole('radio',{name:'Original Puppy pointer'}).check();

 await page.getByRole('radio',{name:'Custom size'}).check();
 const slider=page.locator('#puppy-pointer-size');
 await expect(slider).toBeVisible();
 await expect(slider).toHaveAttribute('min','24');
 await expect(slider).toHaveAttribute('max','96');
 await expect(slider).toHaveAttribute('step','8');
 await slider.focus();
 await slider.press('End');
 await expect(slider).toHaveValue('96');
 await expect(root).toHaveAttribute('data-puppy-cursor-size','custom-96');
 await expect(page.locator('.browser-pointer-preview img').first()).toHaveAttribute('src','/assets/cursors/sizes/puppy_pointer_default_96.svg');
 const large=await page.request.get('/assets/cursors/sizes/puppy_pointer_default_96.svg');
 expect(large.ok()).toBe(true);
 expect(await large.text()).toContain('width="96"');

 await slider.press('Home');
 await expect(slider).toHaveValue('24');
 await expect(root).toHaveAttribute('data-puppy-cursor-size','custom-24');
 const small=await page.request.get('/assets/cursors/sizes/puppy_pointer_default_24.svg');
 expect(small.ok()).toBe(true);
 expect(await small.text()).toContain('width="24"');
 // One puppy_pointer set — there is no dark/light cursor theme.
 await expect(page.getByRole('radio',{name:'Light cursor'})).toHaveCount(0);

 // Interface size no longer silently resizes the mouse pointer.
 await page.getByRole('radio',{name:'Large',exact:true}).check();
 await expect(root).toHaveAttribute('data-puppy-cursor-size','custom-24');
 await page.reload();
 await expect(page.getByRole('radio',{name:'Custom size'})).toBeChecked();
 await expect(page.locator('#puppy-pointer-size')).toHaveValue('24');
 await expect(root).toHaveAttribute('data-puppy-pointer-halo','enabled');
 await page.getByRole('switch',{name:'Highlight mouse clicks'}).uncheck();
 await expect(root).toHaveAttribute('data-puppy-pointer-halo','disabled');
 await page.reload();
 await expect(page.getByRole('switch',{name:'Highlight mouse clicks'})).not.toBeChecked();

 await page.getByRole('switch',{name:'Highlight mouse clicks'}).check();
 await page.getByRole('switch',{name:'Reduced motion'}).check();
 await expect(root).toHaveAttribute('data-puppy-pointer-halo','disabled');
 await page.getByRole('switch',{name:'Reduced motion'}).uncheck();
 await expect(root).toHaveAttribute('data-puppy-pointer-halo','enabled');

 await page.getByRole('button',{name:'Reset pointer customization'}).click();
 await expect(page.getByRole('radio',{name:'Match system size'})).toBeChecked();
 await expect(root).toHaveAttribute('data-puppy-cursor-size','system');
 await expect(root).toHaveAttribute('data-puppy-cursor-theme','dark');
 await expect(page.getByRole('switch',{name:'Highlight mouse clicks'})).toBeChecked();
 await expect(root).toHaveAttribute('data-puppy-pointer-halo','enabled');
});

test('pointer artwork previews use a compact three-tile asset gallery on desktop and mobile',async({page})=>{
 for(const viewport of [{width:360,height:780},{width:390,height:844},{width:1188,height:668},{width:1366,height:768}]){
  await page.setViewportSize(viewport);
  await page.goto('/settings#puppy-pointer-settings');
  const gallery=page.locator('.browser-pointer-preview-grid');
  const tiles=gallery.locator('.browser-pointer-preview-tile');
  await expect(tiles).toHaveCount(3);
  await expect(tiles.nth(0)).toContainText('Normal');
  await expect(tiles.nth(1)).toContainText('Hover');
  await expect(tiles.nth(2)).toContainText('Click');
  await expect(gallery.locator('.browser-pointer-preview-art')).toHaveCount(3);
  const layout=await gallery.evaluate(node=>({
   columns:getComputedStyle(node).gridTemplateColumns.trim().split(/\s+/).length,
   overflow:node.scrollWidth-node.clientWidth,
   tileWidths:[...node.querySelectorAll('.browser-pointer-preview-tile')].map(tile=>tile.getBoundingClientRect().width)
  }));
  expect(layout.columns).toBe(3);
  expect(layout.overflow).toBeLessThanOrEqual(2);
  expect(Math.max(...layout.tileWidths)-Math.min(...layout.tileWidths)).toBeLessThanOrEqual(2);
 }
});

test('pointer artwork is the same in light and dark site themes',async({page})=>{
 await page.emulateMedia({colorScheme:'light'});
 await page.goto('/settings#puppy-pointer-settings');
 await page.getByRole('radio',{name:'Follow device'}).check();
 await expect(page.locator('html')).toHaveAttribute('data-puppy-cursor-theme','light');
 await expect(page.locator('.browser-pointer-preview img').first()).toHaveAttribute('src','/assets/cursors/sizes/puppy_pointer_default_32.svg');
 await page.emulateMedia({colorScheme:'dark'});
 await expect(page.locator('html')).toHaveAttribute('data-puppy-cursor-theme','dark');
 await expect(page.locator('.browser-pointer-preview img').first()).toHaveAttribute('src','/assets/cursors/sizes/puppy_pointer_default_32.svg');
});

test('desktop settings collapse to readable single-column layout on tablet-sized widths',async({page})=>{
 await page.setViewportSize({width:1000,height:900});
 await page.goto('/settings');
 const grid=page.locator('.browser-settings-grid');
 const columns=await grid.evaluate(element=>getComputedStyle(element).gridTemplateColumns.split(' ').length);
 expect(columns).toBe(1);
 await expect(page.getByRole('heading',{name:'Puppy mouse pointer'})).toBeVisible();
 const panel=await page.locator('#puppy-pointer-settings').boundingBox();
 expect(panel.width).toBeGreaterThan(580);
 expect(panel.width).toBeLessThan(800);
});


test('Android Compact interface keeps the system-size Puppy cursor enabled',async({browser})=>{
 const context=await browser.newContext({
  viewport:{width:390,height:844},isMobile:true,hasTouch:true,
  userAgent:'Mozilla/5.0 (Linux; Android 17; SM-A176U1) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'
 });
 try{
  const page=await context.newPage();
  await page.addInitScript(()=>localStorage.setItem('puppy-clicker:cookie-choice:v1',JSON.stringify({version:1,essential:true,functional:true,analytics:false,advertising:false,savedAt:Date.now()})));
  await page.goto('/settings#puppy-pointer-settings');
  await page.getByRole('radio',{name:'Compact',exact:true}).check();
  await expect(page.getByRole('radio',{name:'Compact',exact:true})).toBeChecked();
  await expect(page.locator('html')).toHaveAttribute('data-puppy-cursor-size','system');
  await expect(page.locator('#puppy-pointer-settings')).toContainText('Current pointer: 64 px Puppy pointer');
  await expect(page.locator('.browser-pointer-preview img').first()).toHaveAttribute('src','/assets/cursors/sizes/puppy_pointer_default_64.svg');
  await expect(page.locator('html')).toHaveAttribute('data-puppy-cursor','enabled');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-puppy-cursor-size','system');
  await expect(page.getByRole('radio',{name:'Compact',exact:true})).toBeChecked();
 }finally{await context.close();}
});

test('ChromeOS viewport and text scaling keep browser settings in normal flow',async({page})=>{
 const sizes=[
  {width:390,height:844},
  {width:1000,height:700},
  {width:1188,height:668},
  {width:1366,height:768},
  {width:1920,height:1080}
 ];
 await page.goto('/settings');
 for(const size of sizes){
  await page.setViewportSize(size);
  const result=await page.locator('.browser-settings-grid').evaluate(grid=>{
   const panels=[...grid.querySelectorAll(':scope > .browser-settings-panel')];
   const boxes=panels.map(element=>element.getBoundingClientRect());
   const overlaps=[];
   for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){
    const x=Math.min(boxes[i].right,boxes[j].right)-Math.max(boxes[i].left,boxes[j].left);
    const y=Math.min(boxes[i].bottom,boxes[j].bottom)-Math.max(boxes[i].top,boxes[j].top);
    if(x>1&&y>1)overlaps.push([i,j]);
   }
   return {columns:getComputedStyle(grid).gridTemplateColumns.trim().split(/\s+/).length,
    overlaps,overflow:grid.scrollWidth-grid.clientWidth};
  });
  expect(result.overlaps,`Panels overlap at ${size.width}×${size.height}`).toEqual([]);
  expect(result.overflow,`Horizontal overflow at ${size.width}×${size.height}`).toBeLessThanOrEqual(2);
  if(size.width===1188||size.width===1366||size.width===1920)expect(result.columns).toBe(2);
  if(size.width===1000||size.width===390)expect(result.columns).toBe(1);
 }
 await page.setViewportSize({width:1188,height:668});
 const density=await page.locator('.browser-settings-grid>.browser-settings-panel').first().evaluate(el=>{
  const styles=getComputedStyle(el);
  return {padding:parseFloat(styles.paddingTop),radius:parseFloat(styles.borderTopLeftRadius)};
 });
 expect(density.padding).toBeLessThanOrEqual(19);
 expect(density.radius).toBeLessThanOrEqual(18);
 await page.setViewportSize({width:1440,height:900});
 await page.evaluate(()=>{document.documentElement.style.fontSize='20px';});
 const columns=await page.locator('.browser-settings-grid').evaluate(grid=>getComputedStyle(grid).gridTemplateColumns.trim().split(/\s+/).length);
 expect(columns).toBe(1);
 await page.getByRole('radio',{name:'Original Puppy pointer'}).check();
 await expect(page.locator('.browser-pointer-preview-tile')).toHaveCount(3);
});

test('hybrid ChromeOS touchscreen and trackpad layout does not place panels on top of each other',async({browser})=>{
 const context=await browser.newContext({
  viewport:{width:1366,height:768},deviceScaleFactor:1.25,hasTouch:true,
  userAgent:'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36'
 });
 try{
  const page=await context.newPage();
  await page.goto('/settings');
  const panels=page.locator('.browser-settings-grid > .browser-settings-panel');
  await expect(panels).toHaveCount(6);
  const boxes=await panels.evaluateAll(elements=>elements.map(element=>{
   const r=element.getBoundingClientRect();
   return {left:r.left,right:r.right,top:r.top,bottom:r.bottom};
  }));
  for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){
   const horizontal=Math.min(boxes[i].right,boxes[j].right)-Math.max(boxes[i].left,boxes[j].left);
   const vertical=Math.min(boxes[i].bottom,boxes[j].bottom)-Math.max(boxes[i].top,boxes[j].top);
   expect(horizontal<=1||vertical<=1,`Panels ${i} and ${j} overlap on hybrid ChromeOS`).toBe(true);
  }
 }finally{await context.close();}
});

test('Android high-density cursor slider, gallery and rendered cursor agree',async({browser})=>{
 const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2.8125,isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 (Linux; Android 17; SM-A176U1) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'});
 try{
  const page=await context.newPage();
  await page.addInitScript(()=>{
   localStorage.setItem('puppy-clicker:cookie-choice:v1',JSON.stringify({version:1,essential:true,functional:true,analytics:false,advertising:false,savedAt:Date.now()}));
   localStorage.setItem('puppy-clicker:web-preferences:v1',JSON.stringify({puppyPointerEnabled:true,puppyPointerSizeMode:'custom',puppyPointerCustomSize:96,puppyPointerTheme:'dark'}));
  });
  await page.goto('/settings#puppy-pointer-settings');
  const root=page.locator('html'),slider=page.locator('#puppy-pointer-size');
  await expect(slider).toHaveAttribute('max','64');
  await expect(slider).toHaveValue('64');
  await expect(root).toHaveAttribute('data-puppy-cursor-size','custom-64');
  await expect(page.locator('.browser-pointer-preview img').first()).toHaveAttribute('src','/assets/cursors/sizes/puppy_pointer_default_64.svg');
  await page.evaluate(()=>document.body.dispatchEvent(new PointerEvent('pointermove',{pointerType:'mouse',bubbles:true})));
  await expect(root).toHaveAttribute('data-puppy-cursor-input','mouse');
  expect(await page.locator('body').evaluate(node=>getComputedStyle(node).cursor)).toContain('puppy_pointer_default_64.svg');
  await page.evaluate(()=>document.body.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'touch',bubbles:true})));
  await expect(root).toHaveAttribute('data-puppy-cursor-input','touch');
  expect(await page.locator('body').evaluate(node=>getComputedStyle(node).cursor)).not.toContain('puppy_pointer_default_64.svg');
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('puppy-clicker:web-preferences:v1')).puppyPointerCustomSize)).toBe(96);
  await page.getByRole('radio',{name:'Match system size'}).check();
  await expect(root).toHaveAttribute('data-puppy-cursor-size','system');
  await expect(root).toHaveAttribute('data-puppy-cursor','enabled');
  await expect(page.locator('.browser-pointer-preview img').first()).toHaveAttribute('src','/assets/cursors/sizes/puppy_pointer_default_64.svg');
  await page.evaluate(()=>document.body.dispatchEvent(new PointerEvent('pointermove',{pointerType:'mouse',bubbles:true})));
  expect(await page.locator('body').evaluate(node=>getComputedStyle(node).cursor)).toContain('puppy_pointer_default_64.svg');
  await page.getByRole('radio',{name:'Custom size'}).check();
  await slider.focus();await page.keyboard.press('Home');
  await expect(slider).toHaveValue('24');
  await expect(root).toHaveAttribute('data-puppy-cursor-size','custom-24');
  await expect(page.locator('.browser-pointer-preview img').first()).toHaveAttribute('src','/assets/cursors/sizes/puppy_pointer_default_24.svg');
 }finally{await context.close();}
});

test('desktop settings cards are organized in aligned rows with no orphan panel',async({page})=>{
 await page.setViewportSize({width:1440,height:900});
 await page.goto('/settings');
 const panels=page.locator('.browser-settings-grid > .browser-settings-panel');
 await expect(panels).toHaveCount(6);
 const boxes=await panels.evaluateAll(elements=>Object.fromEntries(elements.map(element=>{
  const r=element.getBoundingClientRect();
  return [element.getAttribute('aria-labelledby'),{left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width}];
 })));
 // Paired rows share tops and bottoms.
 for(const [a,b] of [['browser-appearance','browser-pointer-heading'],['browser-performance','browser-sound']]){
  expect(Math.abs(boxes[a].top-boxes[b].top),`${a} / ${b} tops`).toBeLessThanOrEqual(1);
  expect(Math.abs(boxes[a].bottom-boxes[b].bottom),`${a} / ${b} bottoms`).toBeLessThanOrEqual(1);
 }
 // Sound sits in its jump-nav order, above Notifications and Storage,
 // not orphaned below them.
 expect(boxes['browser-sound'].top).toBeGreaterThan(boxes['browser-appearance'].bottom);
 expect(boxes['browser-notifications'].top).toBeGreaterThan(boxes['browser-sound'].bottom);
 expect(boxes['browser-storage'].top).toBeGreaterThan(boxes['browser-notifications'].bottom);
 // Notifications and Storage span the full grid width.
 const gridWidth=boxes['browser-appearance'].width+boxes['browser-pointer-heading'].width;
 expect(boxes['browser-notifications'].width).toBeGreaterThan(gridWidth);
 expect(boxes['browser-storage'].width).toBeGreaterThan(gridWidth);
 expect(Math.abs(boxes['browser-storage'].left-boxes['browser-appearance'].left)).toBeLessThanOrEqual(1);
 expect(Math.abs(boxes['browser-storage'].right-boxes['browser-pointer-heading'].right)).toBeLessThanOrEqual(1);
});

test('player cache diagnostics card renders, clears a category, keeps protected data',async({page})=>{
 await page.addInitScript(()=>{
  localStorage.setItem('pup-girl-version',JSON.stringify({v2_frost:'girl'}));
  localStorage.setItem('puppy-clicker:qol-favorite-puppies:v1',JSON.stringify(['v2_frost']));
  localStorage.setItem('puppy-clicker:react-native:guest:v1','GUEST_SENTINEL');
  localStorage.setItem('puppy-test-do-not-clear','KEEP');
 });
 await page.setViewportSize({width:390,height:844});
 await page.goto('/settings#browser-storage');
 const card=page.getByTestId('player-cache-diagnostics');
 await expect(card).toBeVisible();
 await expect(card.getByRole('heading',{name:'Player cache on this browser'})).toBeVisible();
 await expect(card).toContainText('Queued actions waiting to sync:');
 await expect(card).toContainText('Last cache update:');
 await card.scrollIntoViewIfNeeded();
 await page.screenshot({path:'/tmp/player-cache-settings-phone.png'});
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1);
 expect(overflow).toBe(true);
 // Clear QoL category; guest sentinel + unrelated keys survive.
 await card.getByRole('button',{name:'Clear Favorites & view state cache'}).click();
 await card.getByRole('button',{name:'Confirm clear'}).click();
 await expect(card).toContainText('cache cleared on this browser');
 const kept=await page.evaluate(()=>({
  guest:localStorage.getItem('puppy-clicker:react-native:guest:v1'),
  sentinel:localStorage.getItem('puppy-test-do-not-clear'),
 }));
 expect(kept.guest).toBe('GUEST_SENTINEL');
 expect(kept.sentinel).toBe('KEEP');
 await page.setViewportSize({width:1440,height:900});
 await page.goto('/settings#browser-storage');
 await expect(page.getByTestId('player-cache-diagnostics')).toBeVisible();
 await page.getByTestId('player-cache-diagnostics').scrollIntoViewIfNeeded();
 await page.screenshot({path:'/tmp/player-cache-settings-desktop.png'});
});
