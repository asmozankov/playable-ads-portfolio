// Read-only browser regression harness. Serve the working tree from a synthetic
// origin, never contact Umami or any external service, and run in fresh contexts.
// Run with installed Playwright: node --test tests/player.test.cjs
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {readFile}=require('fs/promises');
const {resolve,dirname,extname,sep}=require('path');
const root=resolve(__dirname,'..');
const base='http://portfolio.local/playable-ads-portfolio/';
const type={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'application/javascript','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2'};
async function setup(w,h,locale){
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const context=await browser.newContext({viewport:{width:w,height:h},locale,reducedMotion:'reduce'});
 const requests=[];
 await context.route('**/*',async r=>{
  const u=new URL(r.request().url());
  const prefix=new URL(base).pathname;
  if(u.origin!==new URL(base).origin||!u.pathname.startsWith(prefix))return r.abort();
  const rel=decodeURIComponent(u.pathname.slice(prefix.length)||'index.html');
  requests.push(rel);
  const target=resolve(root,rel);if(!target.startsWith(root+sep))return r.abort();
  try{await r.fulfill({body:await readFile(target),contentType:type[extname(target)]});}
  catch{await r.fulfill({status:404,contentType:'text/html',body:'Not found'});}
 });
 const page=await context.newPage();await page.goto(base);
 await page.evaluate(()=>document.fonts.ready);return {browser,context,page,requests};
}
test('single player starts chosen demo on mobile, no duplicates or preloaded playable',async()=>{
 for(const lang of ['en-US','ru-RU']){
  const {browser,page,requests}=await setup(390,844,lang);
  try{
   assert.equal(requests.filter(p=>p.startsWith('playables/')).length,0);
   assert.equal(await page.locator('#hero-play,.project-sampler,#sampler-grid').count(),0,'no duplicate launcher or sampler');
   assert.equal(await page.locator('#game-cover').count(),1);
   const p=page.locator('#game-cover'),b=await p.locator('.round-play').boundingBox();
   assert(b&&b.y>=0&&b.y+b.height<=844,'player action visible in first 390x844 screen');
   assert.equal(await page.locator('#project-select option').count(),8);
   await page.route('**/playables/bow.html',r=>r.fulfill({contentType:'text/html',body:'<canvas width="320" height="480"></canvas>'}));
   await p.click();await page.waitForFunction(()=>document.querySelector('#game-console').dataset.playerState==='displayed');
   assert.equal(await page.locator('#playable-frame').getAttribute('src'),'playables/bow.html');
  }finally{await browser.close();}
 }
});
test('404 cannot be shown as running; retry creates fresh player',async()=>{
 const {browser,page}=await setup(1440,900,'en-US');
 try{
  let hits=0;
  await page.route('**/playables/bow.html',r=>++hits===1?r.fulfill({status:404,contentType:'text/html',body:'Not found'}):r.fulfill({contentType:'text/html',body:'<canvas width="320" height="480"></canvas>'}));
  await page.locator('#game-cover').click();
  await page.waitForFunction(()=>document.querySelector('#game-console').dataset.playerState==='error',{},{timeout:35000});
  assert.equal(await page.locator('#player-retry').isVisible(),true);
  await page.locator('#player-retry').click();
  await page.waitForFunction(()=>document.querySelector('#game-console').dataset.playerState==='displayed');
  assert.equal(hits,2);
  await page.locator('#stop').click();assert.equal(await page.locator('#game-cover').isVisible(),true);
 }finally{await browser.close();}
});

test('one project picker, route, case and preview stay together without loading another demo',async()=>{
 const {browser,page,requests}=await setup(1440,900,'en-US');
 try {
  assert.equal(await page.locator('#project-tabs,[data-case-step],#previous-project,#next-project,#copy-case,#copy-status').count(),0);
  assert.equal(await page.locator('.case-actions button').count(),1);
  assert.match(await page.title(),/Playable Ads Developer$/);
  assert.doesNotMatch(await page.title(),/Motion Circuit/);
  const picker=page.locator('#project-select');
  assert.equal(await picker.locator('option').count(),8);
  assert.match((await picker.locator('option').allTextContents()).join(' '),/Zombie Miner: Harvest.*Zombie Miner: Multipliers/);
  const visited=await page.evaluate(()=>history.length);
  for(const id of ['bow','bl','wwh','tank','statec','farm','multipliers','claw']){
   await picker.selectOption(id);
   assert.equal(await page.locator('#case-title').textContent(),await picker.locator('option:checked').textContent());
   const actionTitle=await page.locator('#showcase-project-title').textContent();
   assert(actionTitle.length>4&&actionTitle!==await picker.locator('option:checked').textContent(),'stage title describes the mechanic, not a second copy of selected name');
   assert.equal(new URL(page.url()).searchParams.get('project'),id);
   assert.equal(await page.locator('#game-cover').getAttribute('data-cover-project'),id);
  }
  await page.locator('[data-lang=ru]').click();
  assert.equal(new URL(page.url()).searchParams.get('lang'),'ru');
  await page.reload();assert.equal(await picker.inputValue(),'claw');
  assert.equal(await page.locator('html').getAttribute('lang'),'ru');
  assert.equal(await page.locator('#copy-case,#copy-status').count(),0);
  assert.equal(await page.locator('.case-actions button').count(),1);
  assert.match(await page.title(),/Playable Ads Developer$/);
  assert.doesNotMatch(await page.title(),/Motion Circuit/);
  await page.locator('#case-play').click();
  assert.equal(await page.locator('#game-cover').evaluate(el=>el===document.activeElement),true);
  assert.equal(requests.filter(p=>p.startsWith('playables/')).length,0);
  assert.equal(await page.evaluate(()=>history.length),visited);
 }finally{await browser.close();}
});
test('expanded game can exit by Escape inside demo; project change stops it and does not auto-play',async()=>{
 const {browser,page,requests}=await setup(390,844,'ru-RU');
 try {
  await page.route('**/playables/bow.html',r=>r.fulfill({contentType:'text/html',body:'<button autofocus>Game input</button><canvas width="320" height="480"></canvas>'}));
  await page.locator('#game-cover').click();await page.waitForFunction(()=>document.querySelector('#game-console').dataset.playerState==='displayed');
  await page.locator('#expand').click();await page.frameLocator('#playable-frame').getByRole('button').press('Escape');
  assert.equal(await page.locator('#expand').getAttribute('aria-pressed'),'false');
  assert.equal(await page.locator('#expand').evaluate(el=>el===document.activeElement),true);
  await page.locator('#project-select').selectOption('claw');
  assert.equal(await page.locator('#game-console').getAttribute('data-player-state'),'idle');
  assert.equal(requests.includes('playables/claw.html'),false);
 }finally{await browser.close();}
});
test('expanded and rotated live demo preserves visible game surface and controls at four screen sizes',async()=>{
 for(const [w,h] of [[320,568],[390,844],[844,390],[1440,900]]){
  const {browser,page}=await setup(w,h,'ru-RU');
  const dimensions=async()=>page.evaluate(()=>{
   const rect=id=>{const el=document.getElementById(id)||document.querySelector('.'+id),r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom};};
   return {game:rect('game-screen'),frame:rect('playable-frame'),cover:rect('game-cover'),bar:rect('console-bar')};
  });
  const assertFit=async(landscape,active)=>{
   const {game,frame,cover,bar}=await dimensions();
   const expected=landscape?16/9:9/16;
   assert(game.h>120&&game.w>120,JSON.stringify({w,h,game,active,landscape}));
   assert(Math.abs(game.w/game.h-expected)<.025,'expanded aspect ratio stays correct');
   assert(game.x>=-1&&game.y>=-1&&game.right<=w+1&&game.bottom<=h+1,'game wholly in viewport');
   assert(bar.y>=game.bottom-1&&bar.bottom<=h+1&&bar.h>=40,'all controls remain below game in viewport');
   if(active){
    assert(Math.abs(frame.h-game.h)<=1&&Math.abs(frame.w-game.w)<=1,'iframe fills screen');
    const canvas=await page.frameLocator('#playable-frame').locator('canvas').boundingBox();
    assert(canvas&&canvas.width>120&&canvas.height>120,'visible rendering surface');
   }else assert(Math.abs(cover.h-game.h)<=1&&Math.abs(cover.w-game.w)<=1,'cover fills screen');
  };
  try{
   await page.route('**/playables/bow.html',r=>r.fulfill({contentType:'text/html',body:'<style>html,body{margin:0;width:100%;height:100%}canvas{width:100%;height:100%}</style><canvas width=320 height=480></canvas>'}));
   await page.locator('#expand').click();await assertFit(false,false);
   await page.locator('#game-cover').click();await page.waitForFunction(()=>document.querySelector('#game-console').dataset.playerState==='displayed');await assertFit(false,true);
   await page.locator('#rotate').click();await assertFit(true,true);
   await page.locator('#rotate').click();await assertFit(false,true);
   await page.locator('#expand').click();assert.equal(await page.locator('#expand').getAttribute('aria-pressed'),'false');
   await page.locator('#stop').click();assert.equal(await page.locator('#game-cover').isVisible(),true);
  }finally{await browser.close();}
 }
});