import { button, picture } from '../stories/show/cues';
import { emoji } from '../art/emoji';
import { Creature, DOT } from '../chars/creature';
import { stand } from '../ui/parts';
import { h, place } from '../core/dom';
import { go, type Ctx } from '../core/scene';
import { sfx, unlockAudio } from '../core/sfx';
import { toStage } from '../core/stage';
import { session, timeLeft } from '../core/store';
import { caption, hush } from '../core/voice';
import { homeButton } from '../ui/parts';
import { beach } from './beach';
import { Paint } from './paint';
import { draw } from './stage';
import { Dance } from './dance';
import type { Shadow } from './memory';
import { Toy, type Role } from './toy';

export async function littleShow(ctx: Ctx, duet?: { done: (show:Shadow) => void; swap: boolean }) {
  if (!session.active) return go('start');
  const image = new Image();
  image.src = 'art/moonbeach.webp';
  await image.decode();
  ctx.check();
  const bg = beach(image);
  const canvas = h('canvas', { width: 1280, height: 800, 'data-test': 'show' });
  const p = new Paint(canvas);
  ctx.root.append(canvas);
  if (!duet) homeButton(ctx);
  const rehearsal=!duet && new URLSearchParams(location.search).has('sail');
  const withDance=!!duet || rehearsal;
  let dance:Dance|undefined;
  const dancer = new Creature(DOT, 160);
  stand(dancer.el,800,459);
  Object.assign(dancer.el.style,{filter:'brightness(.25) sepia(.6) hue-rotate(260deg)',pointerEvents:'none',zIndex:2});
  ctx.root.append(dancer.el);
  ctx.onEnd(()=>dancer.destroy());
  const cues = (['fish','crab'] as const).map((role,i)=>{
    const b=button('cue-'+role,(i===0)!==!!duet?.swap?269:835,212,picture(role,126));
    ctx.root.append(b);
    ctx.on(b,()=>{unlockAudio();act(role);});
    return b;
  });
  let finished=false, prompted='', nextHint=0;
  let speaking = false, flip=0, lamp=0;
  const toy = new Toy(cue => {
    if (cue === 'push') {sfx.boing(); dancer.act('jump',720);}
    if (cue === 'land') sfx.plop();
    if (cue === 'peek') {
      sfx.pop();
      if(withDance && !session.warned) ctx.tell('ls.hatZ');
    }
    if (cue === 'send') sfx.moonhop();
    if (cue === 'catch') {
      sfx.place();
      finished=true;
      if (withDance) {
        dance=new Dance(name=>sfx[name]());
        dancer.el.style.display='none';
        for(const el of controls) el.hidden=true;
      } else {
        dancer.act('spin',680);
        ctx.tell('ls.bravo');
      }
    }
    if (cue === 'help' && !session.warned) {
      speaking = true;
      void ctx.say('mb.yours.zig').then(() => {
        if (ctx.alive && speaking) caption(null);
        speaking = false;
      }).catch(() => {});
    }
  }, session.players.length === 1);
  const controls:HTMLButtonElement[]=[];
  function target(id: string, label: string, x: number, y: number, w: number, height: number, tap: () => void) {
    const el = h('button', { class: 'tappable', 'aria-label': label, 'data-test': id });
    place(el,x,y,w,height);
    ctx.root.append(el);
    controls.push(el);
    const press = () => {
      unlockAudio();
      if (speaking) { speaking = false; hush(); caption(null); }
      tap();
    };
    ctx.on(el,press);
    el.onclick = e => { if (ctx.alive && !e.detail) press(); };
    return el;
  }
  function act(role: Role) {
    if(dance) return;
    finished=false;
    if (toy.time - toy.last[role] > .1) {
      if (role === 'fish') sfx.bubbles();
      else sfx.knock();
    }
    toy.tap(role);
    paint();
  }
  const fish = target('fish','Lantern fish',48,393,435,352,() => act('fish'));
  // Pointer capture keeps a drifting finger on its own role during a second tap.
  let swimmer: number | null = null, startY = 0;
  ctx.on(fish, e => {
    if (swimmer !== null) return;
    swimmer = e.pointerId;
    startY = toStage(e).y;
    if (fish.hasPointerCapture(e.pointerId) || e.buttons) fish.setPointerCapture(e.pointerId);
  });
  fish.onpointermove = e => {
    if (e.pointerId === swimmer) toy.swim(toStage(e).y - startY);
  };
  const release = (e?: PointerEvent) => {
    if (e && swimmer !== e.pointerId) return;
    toy.swim(0);
    swimmer = null;
  };
  fish.onpointerup = fish.onpointercancel = fish.onlostpointercapture = release;
  window.addEventListener('blur', releaseAll);
  function releaseAll() { release(); }
  ctx.onEnd(() => window.removeEventListener('blur',releaseAll));
  target('bulb','Lantern light',483,393,69,235,() => act('fish'));
  target('crab','Jumping crab',612,421,342,313,() => act('crab'));
  target('mini','Little crab',487,655,124,145,() => act('crab'));
  target('zig','Zig',978,353,204,373,() => { toy.last.zig = toy.time; sfx.pop(); paint(); });
  target('puppet','Shadow crab',218,102,637,288,() => act('crab'));
  const flying = h('button', { class: 'tappable', 'aria-label': 'Flip the hat', 'data-test':'flying-hat' });
  place(flying,0,0,250,158);
  ctx.root.append(flying);
  ctx.on(flying,e => {
    const x=toStage(e).x;
    flip=x<toy.hat.x?-1:1;
    toy.flick(x);
    sfx.pop();
    paint();
  });

  const parts=withDance?([0,1] as const).map(i=>{
    const name=i?'zig':'dot';
    const el=h('button',{class:'tappable','data-test':'dance-'+name,
      'aria-label':i?'Dance with Zig':'Dance with Dot'});
    place(el,i*640,118,640,652);
    const hand=place(emoji('hand',92),i?431:117,354);
    hand.classList.add('nudge');
    hand.style.filter='drop-shadow(0 4px 0 #ad5e44)';
    el.append(hand);
    el.hidden=true;
    ctx.root.append(el);
    ctx.on(el,()=>{
      if(!dance)return;
      unlockAudio();
      if(rehearsal && dance.beat==='done') return go('show');
      dance.tap(i);
      nextHint=toy.time+9;
      paint();
    });
    return {el,hand};
  }):[];
  let completed=false;

  function paint() {
    draw(p,bg,toy,dance);
    if(dance) {
      if(session.players.length===1 && dance.waiting && dance.lead!==undefined &&
         dance.time-dance.tapped[dance.lead]>8) dance.tap(dance.lead===0?1:0);
      flying.hidden=true;
      cues.forEach(b=>b.hidden=true);
      canvas.dataset.dance=dance.beat;
      canvas.dataset.lead=dance.lead===undefined?'':dance.lead?'zig':'dot';
      for(const [i,{el,hand}] of parts.entries()){
        el.hidden=dance.beat==='enter' || (!rehearsal && dance.beat==='done');
        hand.style.display=dance.waiting && dance.lead!==i?'block':'none';
      }
      if(dance.prompt && !session.warned && (dance.prompt!==prompted || toy.time>nextHint)){
        prompted=dance.prompt;
        nextHint=toy.time+9;
        ctx.tell(prompted);
      }else if(!dance.prompt && prompted){
        prompted='';
        if(!session.warned){hush();caption(null);}
      }
      if(!completed && dance.beat==='done'){
        completed=true;
        if(duet) duet.done({v:1,end:'shadow',first:toy.first,light:lamp,flip,
          lead:dance.copyLead,jump:dance.lead??0,answer:dance.answer,gather:dance.gather});
        else ctx.tell('ls.bravo');
      }
      return;
    }
    const ready = toy.phase==='ready';
    if(ready && Math.abs(toy.lamp)>Math.abs(lamp))lamp=toy.lamp;
    dancer.el.style.opacity=ready && !toy.near ? '.53' : '.96';
    cues.forEach((b,i)=>{
      b.hidden=!ready || (!!toy.missing && toy.missing!==['fish','crab'][i]);
    });
    const hint = toy.missing==='fish'?'ls.light':toy.missing==='crab'?'ls.hop':'ls.pair';
    if (!ready) {
      if (prompted && !speaking && !session.warned) {hush();caption(null);}
      prompted='';
    } else if (!finished && !session.warned && (hint!==prompted && (!prompted || toy.idle>.55) || toy.time>nextHint && toy.idle>7)) {
      prompted=hint;
      nextHint=toy.time+9;
      ctx.tell(hint);
    }
    const hat = toy.hat;
    flying.hidden = toy.phase === 'ready';
    if (!flying.hidden) {
      const x = hat.x + 44 * Math.sin(hat.angle) - 125;
      const y = hat.y - 44 * Math.cos(hat.angle) - 79;
      flying.style.transform = `translate(${x}px,${y}px)`;
    }
    Object.assign(canvas.dataset, { phase: toy.phase, near: String(toy.near), jumps: toy.jumps,
      launches: toy.launches, light: toy.light.toFixed(2), hint: toy.hint.toFixed(2), peek: toy.peek.toFixed(2), bulb: Math.round(toy.fish.bulbY), flick: toy.flickLift.toFixed(2) });
  }
  let last = performance.now(), raf = 0;
  function frame(now: number) {
    if (!ctx.alive) return;
    if (timeLeft() <= 0) return go('ending');
    if (timeLeft() < 120000 && !session.warned) {
      session.warned = true;
      speaking = false;
      void ctx.say('hub.warn').then(() => caption(null)).catch(() => {});
    }
    // Avoid a leap across the punchline after returning from the background.
    let dt = Math.max(0, Math.min(.08,(now-last)/1000));
    last = now;
    while(dt>0) {
      const step = Math.min(dt,1/120);
      if(dance) {
        toy.time+=step;
        dance.step(step);
      } else toy.step(step);
      dt -= step;
    }
    paint();
    raf = requestAnimationFrame(frame);
  }
  frame(last);
  ctx.onEnd(() => cancelAnimationFrame(raf));
}
