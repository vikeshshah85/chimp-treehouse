import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const base=process.env.GAME_URL||'http://127.0.0.1:14173/';
assert(['127.0.0.1','localhost'].includes(new URL(base).hostname));
const browser=await chromium.launch(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{});
const p=await browser.newPage({viewport:{width:1024,height:640},hasTouch:true});
const cdp=await p.context().newCDPSession(p);
const errors=[];
p.on('pageerror',e=>errors.push(e.message));
p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(base))errors.push(r.url());});
p.setDefaultTimeout(11500);
const el=name=>p.locator('[data-test="'+name+'"]');
const wait=ms=>p.waitForTimeout(ms);
const hit=async id=>{const e=el(id);await e.waitFor();const r=await e.boundingBox();await p.touchscreen.tap(r.x+r.width/2,r.y+r.height/2);};
const state=()=>el('hut').evaluate(e=>({...e.dataset}));
const phase=to=>p.waitForSelector('[data-test=hut][data-phase="'+to+'"]');
const history=()=>p.evaluate(()=>window.__game.save.hut);
const root=base+'?m5#hut';
try{
 await p.goto(root);await phase('door');await wait(1050);
 assert.equal((await state()).edition,'new');
 await hit('hut-brim');await hit('hut-brim');await hit('hut-brim');await wait(8230);
 assert.equal((await state()).phase,'door');
 assert.equal((await state()).brim,'true');assert.equal((await state()).line,'false');
 await hit('hut-back');await el('hat-hut').waitFor();
 assert.equal((await history())?.both,undefined);
 console.log('PASS repeated taps, slow partner, interrupt');
 await wait(1320); // the island deliberately pauses before accepting a story
 for(const id of ['tale-buggy','tale-show','place-snow','boat-home','hat-hut']){
  const cover=await el(id).evaluate(e=>{
    const r=e.getBoundingClientRect(), at=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
    return e.contains(at)?null:at?.outerHTML.slice(0,150)??'outside stage';
  });
  assert.equal(cover,null,id+' covered by '+cover);
 }
 await hit('hat-hut');await phase('door');await hit('hut-line');await wait(1200);assert.equal((await state()).line,'true');
 await hit('hut-brim');await phase('windows');assert.deepEqual((await history()).both,{v:1,gaps:[]});
 await hit('hut-window-1');await wait(300);await hit('hut-window-1');await wait(310);await hit('hut-window-1');
 await wait(280);await hit('hut-window-1');await hit('hut-window-0');
 const hello=(await history()).both;
 assert.equal(hello.lead,1);assert.equal(hello.gaps.length,2);
 await p.evaluate(async()=>{await navigator.serviceWorker.ready;});
 await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await p.context().setOffline(true);await p.reload();await phase('windows');
 assert.deepEqual((await history()).both,hello);
 assert(Number((await state()).echo)>0);
 await hit('hut-window-0');await hit('hut-window-1');assert.equal((await history()).both.lead,0);
 console.log('PASS line first, all island targets clear, three beats, offline reload and new leader');
 await hit('hut-again');await phase('door');
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:241,y:500,id:1},{x:915,y:460,id:2}]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await phase('windows');
 await p.goto(base+'?m5solo#hut-solo');await phase('door');await hit('hut-brim');await p.waitForSelector('[data-phase=windows]',{timeout:17000});
 assert.equal((await history()).p1.v,1);
 assert.equal((await history()).both.lead,0);
 console.log('PASS sock restart, simultaneous gestures, solo help and separate pair memory');
 await p.evaluate(()=>{
  const g=window.__game;
  g.save.hut.p2={v:1,lead:0,gaps:[1,2,3,4]};
  g.save.profiles[0].tales={buggy:{end:'seat',t:123},show:{end:'pocket',t:124}};
  g.save.profiles[1].tales={show:{end:'shadow',t:125}};
  g.persist();
 });
 await p.reload();await phase('windows');assert.equal((await state()).edition,'pocket');assert.equal((await history()).p2,undefined);
 await hit('hut-again');await phase('door');
 await p.touchscreen.tap(403,350); // passenger at 504,438 in stage space
 assert.equal((await state()).brim,'true');assert.equal((await state()).line,'false');
 await p.touchscreen.tap(505,346); // neighbouring red sock
 assert.equal((await state()).line,'true');
 console.log('PASS passenger and neighbouring sock do different jobs');
 await p.evaluate(()=>{const g=window.__game;g.session.players=[g.save.profiles[1]];g.go('hut')});
 await phase('door');assert.equal((await state()).edition,'shadow');
 await p.evaluate(()=>{const g=window.__game;g.session.players=g.save.profiles;g.go('hut')});await phase('windows');assert.equal((await state()).edition,'new');
 assert.equal(await p.evaluate(()=>window.__game.save.profiles[0].tales.buggy.end),'seat');
 await p.evaluate(()=>window.__game.session.endsAt=Date.now()-1);await p.waitForFunction(()=>window.__scene==='ending');
 assert.deepEqual(errors,[]);console.log('PASS bad save, second profile, mixed history, buggy intact, time limit');
}catch(e){await p.screenshot({path:(process.env.SHOT_DIR||'shots')+'/hut-failure.jpg'});console.error(errors);throw e;}
finally{await browser.close()}
