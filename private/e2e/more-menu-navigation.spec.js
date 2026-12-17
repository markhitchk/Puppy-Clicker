import {test,expect} from '@playwright/test';

test.beforeEach(async({page})=>{
 await page.addInitScript(()=>{
  localStorage.setItem('puppy-clicker:cookie-choice:v1',JSON.stringify({
   version:1,essential:true,functional:true,analytics:false,advertising:false,savedAt:Date.now()
  }));
 });
 await page.setViewportSize({width:390,height:844});
 await page.goto('/play');
});

const bar=page=>page.getByTestId('game-bottom-bar');
const moreTab=page=>bar(page).getByRole('tab',{name:/More$/});
const lit=locator=>locator.evaluate(el=>getComputedStyle(el).backgroundColor);
const menuRow=(page,name)=>page.getByRole('button',{name,exact:true});

test('More screens have no chip bar above them',async({page})=>{
 for(const item of ['Pup Care','Puppy Gacha','Puppy Casino','Trade Hub']){
  await moreTab(page).click();
  await menuRow(page,item).click();
  if(item==='Puppy Casino')await page.getByRole('dialog',{name:'Puppy Casino'}).getByRole('button',{name:'Continue',exact:true}).click();
  await expect(menuRow(page,'Game Settings')).toHaveCount(0);
  await expect(page.getByTestId('game-group-switch')).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Open the More menu'})).toHaveCount(0);
  await expect(bar(page)).toBeVisible();
 }
});

test('Settings keeps the bottom bar and backs out to the More menu',async({page})=>{
 await moreTab(page).click();
 await menuRow(page,'Pup Care').click();
 await moreTab(page).click();
 await menuRow(page,'Game Settings').click();
 await expect(bar(page)).toBeInViewport({ratio:1});
 expect(await lit(moreTab(page))).not.toBe(await lit(bar(page).getByRole('tab',{name:/Shop$/})));
 await expect(page.getByRole('button',{name:'← Back to Care'})).toHaveCount(0);
 await page.getByRole('button',{name:'← More menu',exact:true}).click();
 await expect(menuRow(page,'Game Settings')).toBeVisible();
});

test('browser back from Settings returns to the More menu',async({page})=>{
 await moreTab(page).click();
 await menuRow(page,'Game Settings').click();
 await expect(page.getByRole('button',{name:'← More menu',exact:true})).toBeVisible();
 await page.goBack();
 await expect(menuRow(page,'Game Settings')).toBeVisible();
});

test('bottom bar leaves Settings for another tab',async({page})=>{
 await moreTab(page).click();
 await menuRow(page,'Game Settings').click();
 await bar(page).getByRole('tab',{name:/Shop$/}).click();
 await expect(page.getByRole('button',{name:'← More menu'})).toHaveCount(0);
 await expect(page.getByRole('heading',{name:/PUPPY CLICKER Shop$/})).toBeVisible();
});
