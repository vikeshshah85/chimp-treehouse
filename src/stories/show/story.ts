import { DOT, ZIG } from '../../chars/creature';
import { emoji } from '../../art/emoji';
import { h, place } from '../../core/dom';
import { Ctx, go } from '../../core/scene';
import { sfx, unlockAudio } from '../../core/sfx';
import { endings, persist, save, timeLeft } from '../../core/store';
import type { Pocket,Shadow } from '../../show/memory';
import { caption } from '../../core/voice';
import type { Story, Teller } from '../../scenes/story';
import { chooseStep, hugStep, stopStep } from '../../ui/routine';
import { stand } from '../../ui/parts';
import { littleShow } from '../../show/scene';
import { Boat,toes } from '../../show/boat';
import { Paint } from '../../show/paint';
import { crab,hat } from '../../show/puppets';
import { arc, bell, mix, smooth, Toy, wave as recoil } from '../../show/toy';
import { button,picture } from './cues';

export const story:Story={
  id:'show',order:2,backdrop:'moonbeach',weather:'night',music:'island',
  line:'ls.title',label:'Show',pic:()=>picture('hat'),cast:[ZIG,DOT],
  remember:{shadow:{line:'ls.bigLast',by:0},pocket:{line:'ls.smallLast',by:1}},
  card:'mission.show',steps:[
    {word:'Ask',pic:'heart',say:'ls.home'},
    {word:'Listen',pic:'ear',say:'ls.listen'},
    {word:'Change',pic:'together',say:'ls.plan'}
  ],tell
};

async function tell(t:Teller){
  const {ctx,sides}=t, z=t.who('zig'), d=t.who('dot');
  const say=(line:string)=>ctx.say('ls.'+line);
  const zig=(line:string)=>t.says(z,'ls.'+line);
  const dot=(line:string)=>t.says(d,'ls.'+line);
  const timer=setInterval(()=>{if(timeLeft()<=0)go('ending');},500);
  ctx.onEnd(()=>clearInterval(timer));
  const start=()=>unlockAudio();
  ctx.root.addEventListener('pointerdown',start,true);
  ctx.onEnd(()=>ctx.root.removeEventListener('pointerdown',start,true));
  const canvas=h('canvas',{width:1280,height:800,style:{position:'absolute',zIndex:3,pointerEvents:'none'}});
  ctx.root.append(canvas);
  const p=new Paint(canvas), toy=new Toy(()=>{});
  // A reveal has no clock until the child touches the hat.
  let lifted:number|undefined, step=-20, stageAt=-20;
  let theatre=false, pocket=false, lastFrame=0;
  const boat=new Boat();
  const tiny:Pocket={v:1,end:'pocket',first:1,last:1,leftDot:d.home<640,wait:0,pause:0};
  let memory:Shadow|Pocket=tiny;
  // The feet stay planted through anticipation. Zig always overshoots,
  // while Dot waits to see the landing before trying her smaller step.
  function bounce(i:number,high:boolean){
    const a=sides[i], eager=a===z;
    const height=high?(eager?98:66):(eager?48:25);
    const rig=a.chimp.el.querySelector('.rig')!;
    const animation=rig.animate([
      {transform:'none'},
      {offset:eager?.14:.29,transform:'scale(1.12,.78)'},
      {offset:eager?.28:.41,transform:'translateY(-30px) scale(.9,1.1)'},
      {offset:.54,transform:'translateY(-'+height+'px) rotate('+(eager?-14:8)+'deg)'},
      {offset:.77,transform:'scale(1.16,.83)'},
      {offset:.89,transform:'scale(.96,1.045)'},
      {transform:'none'}
    ],{duration:eager?640:860,easing:'ease-in-out'});
    animation.onfinish=()=>animation.cancel();
  }
  const pupils=sides.map(a=>a.chimp.el.querySelectorAll<SVGElement>('.pupil,.glint'));
  sides.forEach((a,i)=>ctx.on(a.chimp.el,()=>{
    if(!theatre && !pocket && lifted===undefined) bounce(i,false);
  }));
  let raf=0, active=true;
  const began=performance.now();
  const seconds=()=>(performance.now()-began)/1000;
  const fold=h('div',{style:{position:'absolute',top:'170px',height:'570px',width:'186px',
    left:(d.home<640?36:966)+'px',borderRadius:'42px 42px 94px 94px',zIndex:8,
    pointerEvents:'none',background:'repeating-linear-gradient(90deg,#722359,#e05475 32px,#9f2762 62px)',
    borderBottom:'14px solid #ffcc56',transition:'transform .55s',transformOrigin:d.home<640?'left':'right'}});
  fold.style.width='278px';
  function curtain(amount:number){fold.style.transform='scaleX('+amount+')';}
  function paint(){
    if(!active)return;
    const now=seconds(), bob=Math.sin(5*now);
    const dt=Math.min(.04,now-lastFrame);
    lastFrame=now;
    toy.time=now;
    if(!theatre) pupils.forEach((eyes,i)=>{
      const focus=lifted===undefined?2+Math.sin(2*now):3;
      const up=lifted===undefined?2:2-6*arc((now-lifted-.1-i*.09)/.72)-5*arc((now-step-.25)/.72);
      eyes.forEach(eye=>eye.style.translate=focus+'px '+up+'px');
    });
    p.c.clearRect(0,0,1280,800);
    const baby=(x:number,y:number,size:number,tilt=0)=>{
      const a=toy.crab();
      p.at(x,y,tilt,size);p.c.translate(-a.x,-a.y);crab(p,toy);p.end();
    };
    const brim=(x:number,y:number,size:number,angle:number,flex=0)=>hat(p,toy,false,{x,y,size,angle,flex});
    if(theatre){
      const drop=now-stageAt;
      p.at(0,-578*(1-smooth(drop/.51))+26*recoil(drop-.5));
      p.path('M292 156 Q640 205 988 156 L967 540 Q640 520 313 540Z',
        p.grad(156,540,'#ffd180','#fff5d1','#ffba8b'),'#944764',7);
      for(const s of [-1,1]){
        p.at(640,168,0,s,1);
        p.path('M0 0 H380 L364 382 Q297 400 239 373 L286 209 Q112 173 0 0',p.grad(0,380,'#ed6583','#982259','#c1386b'),'#702053',5);
        p.line('M278 213 L361 233','#ffce56',18);
        for(let i=0;i<5;i++)p.star(45+i*69,25+i*12,11,'#fff29d',now*.4);
        p.end();
      }
      p.end();
    }
    p.halo(640,678,420,'#ffdb9a',85);
    if(!pocket){
      const age=lifted===undefined ? 0 : now-lifted;
      const base=640+82*Math.sin(2*(lifted??now));
      const tuck=bell(age/.19);
      const jump=(age-.12)/.62;
      const u=smooth(jump);
      const x=mix(base,546,u);
      const wobble=recoil(age-.74);
      p.oval(mix(base,640,u),688,170+60*u,18,'#63367655');
      if(age<.14) toes(p,now,base,684,8,29,tuck);
      else {
        // The stowaway starts behind the big crab, then hops out a beat late.
        const hop=(age-.78)/.55;
        if(hop>0){
          const littleX=mix(x,766,smooth(hop));
          const copy=(now-step-.53)/.52;
          baby(littleX,682-122*arc(hop)-78*arc(copy),.58,-.28*bell(hop)+.2*recoil(age-1.33)+.3*bell(copy));
        }
        baby(x,679-55*arc(jump),.64+.36*smooth((age-.14)/.18),.06*wobble);
      }
      brim(x,mix(626,558,u)-145*arc(jump)+23*tuck+11*wobble+bob*4,
        1.76-.59*u,.043*Math.sin(15*now)*(1-u)-.10*u+.22*bell(jump)+.16*wobble,
        tuck+wobble);
    }else boat.draw(p,toy,dt);
    raf=requestAnimationFrame(paint);
  }
  function halt(){active=false;cancelAnimationFrame(raf);}
  ctx.onEnd(halt);
  paint();
  const audience=(visible:boolean)=>t.chimps.forEach(c=>{
    c.el.style.transition='opacity .6s, translate .7s';
    c.el.style.opacity=visible?'1':'0';
    c.el.style.pointerEvents=visible?'auto':'none';
    c.el.style.translate=visible?'0':'0 180px';
    c.el.style.zIndex='5';
  });
  audience(false);
  async function tapHat(find=false){
    const b=button(find?'find':'lift',640,find?295:340,emoji('hand',92));
    const area=place(h('button',{'data-test':'walking-hat',class:'tappable'}),341,415,600,306);
    area.style.zIndex='9';
    ctx.root.append(area,b);
    await ctx.prompt(find?'ls.find':'ls.hat',[b],Promise.race([ctx.tap(area),ctx.tap(b)]));
    b.remove();area.remove();sfx.boing();
  }
  await tapHat();
  lifted=seconds();
  await ctx.wait(865);
  sfx.pop();
  await ctx.wait(490);
  await zig('two');
  await dot('invite');
  await ctx.prompt('ls.step',[d.chimp.el],ctx.tap(d.chimp.el));
  caption(null);
  step=seconds();bounce(sides.indexOf(d),true);sfx.boing();
  await ctx.wait(535);sfx.pop();
  await ctx.wait(340);bounce(sides.indexOf(z),false);
  await ctx.wait(380);
  theatre=true;stageAt=seconds();
  pupils.forEach(eyes=>eyes.forEach(e=>e.style.translate=''));
  await zig('stage');
  z.chimp.setMood('excited');
  audience(true);
  await zig('call');
  d.chimp.setMood('scared');d.chimp.setAura(0);
  ctx.root.append(fold);
  await ctx.wait(220);curtain(.96);
  await dot('hide');
  curtain(.59);
  await zig('open');
  await stopStep(ctx,sides,'ls.stop');
  curtain(.95);
  await say('notice');
  curtain(.35);
  // The grown-up's solo profile gets to care for each friend.
  if(t.duo) await hugStep(ctx,sides,'ls.hug');
  else for(const a of [d,z]){
    t.lookAfter(a);
    await hugStep(ctx,[a],'ls.hug');
  }
  t.mood('calm');
  const ears=sides.map(a=>{
    const b=button('listen-'+a.chimp.kind.id,a.home,339,emoji('ear',92));
    ctx.root.append(b);
    return b;
  });
  // Both wishes are heard even when two fingers land in the same frame.
  const queue:number[]=[];
  let wake=()=>{};
  ears.forEach((b,i)=>{
    const hear=()=>{
      if(!b.isConnected)return;
      sfx.pop();b.remove();queue.push(i);wake();
    };
    ctx.on(b,hear);ctx.on(sides[i].chimp.el,hear);
  });
  for(let i=0;i<2;i++){
    if(!queue.length)await ctx.prompt('ls.ears',ears.filter(b=>b.isConnected),new Promise<void>(r=>wake=r));
    const a=sides[queue.shift()!];
    a.chimp.setMood(a===z?'excited':'sorry');
    await t.says(a,'ls.'+a.chimp.kind.id);
    a.chimp.setMood('calm');
  }
  await zig('ask');
  await say('wait');
  await ctx.wait(3000);
  await dot('idea');await dot('other');
  t.lookAfter(d);
  const end=await chooseStep(ctx,d,[
    {id:'shadow',pic:picture('shadow',98),line:'ls.shadow'},
    {id:'rush',pic:picture('rush',98),line:'ls.rush',bad:async()=>{
      curtain(.97);d.chimp.setMood('sorry');
      await dot('no');await zig('close');
      curtain(.35);d.chimp.setMood('calm');
    }},
    {id:'pocket',pic:picture('pocket',98),line:'ls.pocket'}
  ],'ls.which',175,'ls.retry');
  fold.remove();
  if(end==='shadow'){
    await dot('cover');await dot('partner');
    halt();
    const layer=h('div',{style:{position:'absolute',inset:0,zIndex:10}});
    ctx.root.append(layer);
    const sub=new Ctx(layer);
    const off=ctx.onEnd(()=>sub.end());
    let done!:(show:Shadow)=>void;
    const bowed=new Promise<Shadow>(resolve=>done=resolve);
    await littleShow(sub,{done,swap:t.round%2===1});
    memory=await bowed;ctx.check();
    await say('end');
    if(!endings)await say('kind');
    layer.style.transition='opacity .65s';
    layer.style.opacity='0';
    canvas.remove();
    audience(false);
    t.mood('calm');
    await ctx.wait(700);
    sub.end();off();layer.remove();

  }else{
    audience(false);
    await zig('bye');
    theatre=false;pocket=true;
    sides.forEach(a=>{a.chimp.resize(264);stand(a.chimp.el,a.home<640?265:1015,704);});
    await dot('seat');await dot('rock');
    for(let round=0;round<2;round++){
      if(round)await zig('wave');
      const marks=sides.map((a,i)=>{
        const b=button('rock-'+a.chimp.kind.id,i?1015:265,258,emoji('hand',85));
        ctx.root.append(b);
        return b;
      });
      let tipped:number|undefined;
      const touched=marks.map((b,i)=>new Promise<number>(resolve=>{
        const push=()=>{
          if(!b.isConnected)return;
          tipped??=seconds();
          b.remove();boat.tip(i?-1:1);
          bounce(i,true);sfx.plop();resolve(i);
        };
        ctx.on(b,push);ctx.on(sides[i].chimp.el,push);
      }));
      const first=await ctx.prompt('ls.rockBoth',marks,Promise.race(touched));
      const other=1-first;
      if(marks[other].isConnected)await ctx.prompt(sides[other]===d?'ls.rockD':'ls.rockZ',[marks[other]],touched[other]);
      caption(null);
      const delay=Math.min(5,Math.round((seconds()-(tipped??seconds()))*4));
      if(round){tiny.last=first?-1:1;tiny.pause=delay;}
      else {tiny.first=first?-1:1;tiny.wait=delay;}
      boat.toss(seconds(),!!round);
      await ctx.wait(192);sfx.moonhop();await ctx.wait(865);sfx.plop();await ctx.wait(280);
    }
    await zig('gone');await tapHat(true);boat.find(seconds());
    await ctx.wait(810);await dot('here');
    t.mood('joy');
    z.chimp.act('nod');await ctx.wait(310);d.chimp.act('nod');
    await dot('end');
    t.mood('calm');
    if(!endings)await say('kind');
    canvas.style.transition='opacity .8s';
    canvas.style.opacity='0';
    await ctx.wait(840);
  }
  if(!endings){
    z.chimp.act('nod');
    await say('home');
    await ctx.wait(460);d.chimp.act('nod');
    await ctx.wait(1550);
  }
  halt();caption(null);
  save.littleShow=memory;
  persist();
  return end;
}
