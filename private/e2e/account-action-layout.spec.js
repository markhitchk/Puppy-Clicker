import {test,expect} from '@playwright/test';

for (const width of [360,390,768,980]) {
 test('home account actions remain distinct and readable at '+width+'px',async({page})=>{
  await page.setViewportSize({width,height:850});
  await page.goto('/');
  const card=page.locator('.split-cta');
  await card.scrollIntoViewIfNeeded();
  const open=card.getByRole('link',{name:'Open Account Management'});
  const create=card.getByRole('link',{name:'Create Pup Account'});
  const recover=card.getByRole('link',{name:'Forgot your login? Recover your Pup Account'});
  await expect(open).toBeVisible();await expect(create).toBeVisible();await expect(recover).toBeVisible();
  const boxes=await Promise.all([open,create,recover].map(x=>x.boundingBox()));
  for(const b of boxes){expect(b.width).toBeGreaterThan(80);expect(b.x).toBeGreaterThanOrEqual(-1);expect(b.x+b.width).toBeLessThanOrEqual(width+1);}
  for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){
   const [a,b]=[boxes[i],boxes[j]];
   const overlapX=Math.max(0,Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x));
   const overlapY=Math.max(0,Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y));
   expect(overlapX*overlapY).toBeLessThanOrEqual(1);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 });
}


for (const width of [320,360,390,768,1024,1440]) {
 test('signed-in account controls and password form fit at '+width+'px',async({page})=>{
  await page.setViewportSize({width,height:850});
  await page.goto('/account');
  // Compact dashboard: rare forms start collapsed on phone, open on desktop.
  for(const name of [/Profile settings/,/Username & password login/]){
   const toggle=page.getByRole('button',{name}).first();
   if(await toggle.getAttribute('aria-expanded')==='false')await toggle.click();
  }
  const controls=page.locator('.account-management-actions');
  const accountCard=page.locator('.account-management-card');
  await expect(accountCard).toBeVisible();
  const buttons=[
   controls.getByRole('link',{name:'Account recovery'}),
   controls.getByRole('button',{name:'Refresh account details'}),
   controls.getByRole('button',{name:'Sign out'})
  ];
  await expect(controls).toHaveCSS('display','grid');
  const boxes=await Promise.all(buttons.map(x=>x.boundingBox()));
  const card=await accountCard.boundingBox();
  for(let i=0;i<boxes.length;i++){
   const b=boxes[i];
   expect(b.width).toBeGreaterThan(100);
   expect(b.x).toBeGreaterThanOrEqual(card.x-1);
   expect(b.x+b.width).toBeLessThanOrEqual(card.x+card.width+1);
   if(i>0&&width<1051)expect(b.y-(boxes[i-1].y+boxes[i-1].height)).toBeGreaterThanOrEqual(10);
   if(i>0&&width>=1051)expect(Math.abs(b.y-boxes[0].y)).toBeLessThanOrEqual(2);
  }
  expect(Math.max(...boxes.map(b=>b.width))-Math.min(...boxes.map(b=>b.width))).toBeLessThanOrEqual(2);
  const passwordButton=page.getByRole('button',{name:/Update password login|Enable password login/});
  const form=page.locator('.account-credentials');
  const formBox=await form.boundingBox(),submitBox=await passwordButton.boundingBox();
  expect(submitBox.width).toBeGreaterThan(100);
  expect(submitBox.x).toBeGreaterThanOrEqual(formBox.x-1);
  expect(submitBox.x+submitBox.width).toBeLessThanOrEqual(formBox.x+formBox.width+1);
  const profileRow=page.locator('.profile-row').first();
  const edit=profileRow.getByRole('button',{name:'Edit name'});
  await expect(edit).toBeVisible();
  const rowBox=await profileRow.boundingBox(),editBox=await edit.boundingBox();
  expect(editBox.width).toBeLessThanOrEqual(Math.max(170,rowBox.width/2));
  expect(editBox.x+editBox.width).toBeLessThanOrEqual(rowBox.x+rowBox.width+1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 });
}
test('homepage account actions use separate grouped links on desktop and mobile',async({page})=>{
 for(const width of [360,1440]){
  await page.setViewportSize({width,height:900});
  await page.goto('/');
  const group=page.locator('.home-account-actions');
  await expect(group.getByRole('link',{name:'Open Account Management'})).toBeVisible();
  await expect(group.getByRole('link',{name:'Create Pup Account'})).toBeVisible();
  const recovery=page.locator('.home-account-recovery');
  await expect(recovery).toBeVisible();
  const r=await recovery.boundingBox();
  for(const link of await group.getByRole('link').all()){
   const b=await link.boundingBox();
   expect(r.y).toBeGreaterThanOrEqual(b.y+b.height+8);
  }
  if(width===360)await expect(group).toHaveCSS('flex-direction','column');
  else await expect(group).toHaveCSS('flex-direction','row');
 }
});

test('account shortcut buttons stay in one compact responsive grid',async({page})=>{
 for(const width of [360,390,768,1188,1440]){
  await page.setViewportSize({width,height:760});
  await page.goto('/account');
  const shortcuts=page.locator('.account-shortcut-grid');
  await expect(shortcuts).toBeVisible();
  await expect(shortcuts.getByRole('link',{name:/Check my PupEye status/})).toBeVisible();
  await expect(shortcuts.getByRole('link',{name:/About PupEye/})).toBeVisible();
  const result=await shortcuts.evaluate(element=>{
   const bounds=element.getBoundingClientRect();
   const buttons=[...element.querySelectorAll('a,button')].map(node=>node.getBoundingClientRect());
   return {overflow:element.scrollWidth-element.clientWidth,
    outside:buttons.some(rect=>rect.left<bounds.left-1||rect.right>bounds.right+1),
    overlaps:buttons.some((box,i)=>buttons.some((other,j)=>i!==j&&Math.min(box.right,other.right)-Math.max(box.left,other.left)>1&&Math.min(box.bottom,other.bottom)-Math.max(box.top,other.top)>1))};
  });
  expect(result.overflow).toBeLessThanOrEqual(2);
  expect(result.outside).toBe(false);
  expect(result.overlaps).toBe(false);
 }
});

test('account content uses two balanced stacks on desktop without losing mobile sections',async({page})=>{
 for(const width of [390,1188,1440]){
  await page.setViewportSize({width,height:768});
  await page.goto('/account');
  const first=page.locator('.account-primary-stack'),second=page.locator('.account-secondary-stack');
  await expect(first.getByRole('heading',{name:/Cloud game progress/})).toBeVisible();
  await expect(first.getByRole('heading',{name:/Your inventory/})).toBeVisible();
  await expect(second.getByRole('heading',{name:/Account management/})).toBeVisible();
  const a=await first.boundingBox(),b=await second.boundingBox();
  if(width>=1188){expect(b.x).toBeGreaterThanOrEqual(a.x+a.width);expect(Math.abs(a.y-b.y)).toBeLessThanOrEqual(2);}
  else expect(b.y).toBeGreaterThanOrEqual(a.y+a.height);
 }
});
