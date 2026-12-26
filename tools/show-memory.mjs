// Only run against the local preview with a disposable browser profile.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const base=process.env.GAME_URL || 'http://127.0.0.1:14173/';
assert(['localhost','127.0.0.1'].includes(new URL(base).hostname));
const b=await chromium.launch(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{});
const p=await b.newPage({hasTouch:true,viewport:{width:1024,height:640}});
const errors=[];
p.on('pageerror',e=>errors.push(e.message));
p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(base)) errors.push(r.url());});
const key='little-show-preview-v1';
const current=()=>p.evaluate(()=>window.__game.save.littleShow);
const start=()=>p.waitForSelector('[data-test=lift]');
const reload=async show=>{
 await p.evaluate(({key,show})=>{
  const s=window.__game.save;
  s.profiles[0].tales={buggy:{t:1,end:'seat'}};
  localStorage.setItem(key,JSON.stringify({...s,littleShow:show}));
 },{key,show});
 await p.reload();await start();
 assert.equal(await p.evaluate(()=>window.__game.save.profiles[0].tales.buggy.end),'seat');
};
try{
 await p.goto(base+'?fast#story');
 await start();
 await p.evaluate(async()=>{await navigator.serviceWorker.ready});
 await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await p.context().setOffline(true);
 const good={v:1,end:'shadow',first:'fish',light:-2,flip:1,lead:0,jump:1,answer:5,gather:4};
 for (const bad of [undefined,null,[],false,{}, {...good,v:2},{...good,light:155},{...good,lead:'x'},{...good,end:'pocket'},{...good,events:[1,2]}]) {
  await reload(bad);assert.equal(await current(),undefined);
 }
 await reload(good);assert.deepEqual(await current(),good);
 console.log('PASS warmed offline story, legacy save, malformed replay and valid replay');
 const go=name=>p.evaluate(name=>window.__game.go(name),name);
 await go('grownups');
 assert.equal(await p.locator('[data-test=screening]').count(),0);
 await p.locator('[data-test=replay-show]').tap();
 await p.waitForSelector('[data-pose=caught]');
 await go('tale:show');await start();
 await p.locator('[data-test=walking-hat]').tap();await p.waitForTimeout(420);
 await go('hub');await p.waitForTimeout(450);
 assert.equal(await p.locator('[data-test=screening], [data-test=walking-hat]').count(),0);
 assert.deepEqual(await current(),good);
 await go('tale:show');await start();
 assert.equal(await p.locator('[data-test=lift]').count(),1);
 await p.evaluate(()=>window.__game.session.endsAt=Date.now()-1);
 await p.waitForFunction(()=>window.__scene==='ending');
 assert.deepEqual(await current(),good);
 assert.deepEqual(errors,[]);
 console.log('PASS offline parent playback, exit, interrupted story keeps last show, re-entry and expiry');
}finally{await b.close()}
