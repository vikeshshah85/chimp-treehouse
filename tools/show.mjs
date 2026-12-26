// Run against a local production preview. Browser clock advances only where specified.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const base = process.env.GAME_URL || 'http://127.0.0.1:14173/';
if (!['localhost','127.0.0.1'].includes(new URL(base).hostname)) throw Error('Local preview only');
const opts = process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : process.platform==='win32' ? {channel:'chrome'} : {};
const browser = await chromium.launch(opts);
const errors = [];
const observe = page => {
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => { if (r.url().startsWith('http') && !r.url().startsWith(base)) errors.push(r.url()); });
};
const out = process.env.SHOT_DIR || 'shots/show';
fs.mkdirSync(out,{recursive:true});
let page, stage;
try {
  for(const mode of ['solo','duo']){
    const viewport = mode==='solo' ? {width:800,height:400} : {width:1280,height:800};
    page=await browser.newPage({hasTouch:true,viewport,serviceWorkers:'block'});
    observe(page);
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now()+1200));
    await page.addInitScript(()=>{
      localStorage.setItem('chimp-treehouse-v1', JSON.stringify({v:1,profiles:[{plays:{buggy:3},tales:{buggy:{end:'seat',t:21}}},{plays:{}}]}));
    });
    await page.goto(base+(mode==='solo'?'#show-solo':'#show'));
    stage=page.locator('[data-test=show]');
    await stage.waitFor({state:'attached'});
    const state=()=>stage.evaluate(el=>({...el.dataset}));
    const tick=ms=>page.clock.runFor(ms);
    const reset=async()=>{
      await page.evaluate(()=>window.__game.go('show'));
      await stage.waitFor({state:'attached'});
      assert.equal((await state()).launches,'0');
    };
    const points = {fish:[245,606],crab:[792,616],home:[54,54],mini:[559,738],puppet:[536,304],zig:[1065,502]};
    const point=role=>{
      const [x,y]=points[role], k=viewport.height/800;
      return {x:x*k+(viewport.width-1280*k)/2,y:y*k};
    };
    const tap=async role=>{const {x,y}=point(role);await page.touchscreen.tap(x,y);};
    assert.equal(await page.evaluate(()=>window.__game.session.players.length),mode==='solo'?1:2);
    await tap('crab');
    assert.equal((await state()).jumps,'1','immediate first tap');
    await tick(1450);
    assert.equal((await state()).launches,'0');
    await tap('fish');
    await tick(550);
    assert.equal((await state()).phase,'toss');
    const bat=async()=>{
      const pos=await page.locator('[data-test=flying-hat]').boundingBox();
      await page.touchscreen.tap(pos.x+pos.width*.33,pos.y+pos.height*.5);
      await tick(170);
      assert(+((await state()).flick)>.65);
    };
    await bat();
    await tick(1330);
    assert.equal((await state()).phase,'caught');
    assert.equal((await state()).peek,'0.00');
    await bat();
    await tick(2700);
    assert.equal((await state()).phase,'ready');
    console.log('PASS',mode,'early jump, lone crab, slow crab then fish, landing and return');
    await tap('fish');
    await tick(900);
    assert(+((await state()).light)>.96);
    assert.equal((await state()).launches,'1');
    await tap('fish');
    await tick(880);
    assert(+((await state()).light)<.04);
    await tap('fish');
    await tick(4000);
    assert(+((await state()).hint)>.7);
    await tap('crab');
    await tick(600);
    assert.equal((await state()).launches,'2');
    console.log('PASS',mode,'fish close and back, hint, fish then crab on replay');
    await page.evaluate(()=>window.oldStage=document.querySelector('canvas'));
    await tap('home');
    await tick(220);
    assert.equal(await page.evaluate(()=>window.__scene),'hub');
    await reset();
    await tick(1000);
    assert.equal(await page.evaluate(()=>window.oldStage.dataset.phase),'toss');
    assert.equal((await state()).jumps,'0');
    await tap('puppet');
    await tap('mini');
    await tap('zig');
    assert.equal((await state()).jumps,'1');
    console.log('PASS',mode,'exit mid-flight, stopped old canvas, re-entry, shadow and companion');
    await reset();
    const cdp=await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:['fish','crab'].map((r,id)=>({...point(r),id}))});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
    await tick(550);
    assert.equal((await state()).launches,'1');
    for(let i=0;i<12;i++) await tap(i%2?'crab':'fish');
    await tick(4600);
    assert.equal((await state()).phase,'ready');
    assert.equal((await state()).launches,'1');
    await reset();
    const swimPoint=point('fish');
    const touch=async(type,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:y?[{x:swimPoint.x,y,id:1}]:[]});
    await touch('touchStart',swimPoint.y);
    await touch('touchMove',swimPoint.y-100);
    await tick(550);
    const high=+(await state()).bulb;
    await touch('touchCancel');
    await tick(500);
    assert(+(await state()).bulb>high+54,'swim and cancel');
    console.log('PASS',mode,'tilt and release, airborne and caught hat interaction');
    await reset();
    for(let i=0;i<16;i++) await tap(i%2?'crab':'fish');
    await tick(4500);
    assert.equal((await state()).launches,'1');
    console.log('PASS',mode,'simultaneous, cancelled, rapid and in-flight touches');
    if(mode==='solo'){
      await reset();
      await tick(8200);
      assert.equal((await state()).jumps,'0');
      for(const role of ['crab','fish']){
        await reset();
        await tap(role);
        await tick(7800);
        assert.equal((await state()).launches,'1');
      }
      console.log('PASS no input and both one-sided assists');
    }
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('chimp-treehouse-v1')).profiles[0].tales.buggy.end),'seat');
    assert.equal(await page.evaluate(()=>window.__game.save.profiles[0].tales),undefined);
    await page.evaluate(()=>window.__game.session.endsAt=Date.now()+98000);
    await tick(100);
    assert(await page.evaluate(()=>window.__game.session.warned));
    await page.evaluate(()=>window.__game.session.endsAt=Date.now()-1);
    await tick(100);
    assert.equal(await page.evaluate(()=>window.__scene),'ending');
    assert(!await page.evaluate(()=>window.__sceneError));
    console.log('PASS',mode,'synthetic save isolation, warning and timed exit');
    await page.close();
  }
  page=await browser.newPage({hasTouch:true});
  observe(page);
  await page.goto(base+'#show');
  await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  await page.context().setOffline(true);
  await page.reload();
  await page.locator('[data-test=fish]').tap();
  await page.locator('[data-test=crab]').tap();
  await page.waitForSelector('canvas[data-launches="1"]');
  console.log('PASS warmed offline reload and play');
  assert.deepEqual(errors,[]);
} catch(e) {
  if(page && !page.isClosed()) await page.screenshot({path:out+'/show-failure.png',timeout:3500}).catch(()=>{});
  throw e;
} finally {await browser.close();}
