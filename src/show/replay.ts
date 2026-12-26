import { Creature,DOT,ZIG } from '../chars/creature';
import { h } from '../core/dom';
import type { Ctx } from '../core/scene';
import { stand } from '../ui/parts';
import { beach } from './beach';
import { Boat } from './boat';
import { Dance } from './dance';
import type { Keepsake } from './memory';
import { Paint } from './paint';
import { draw } from './stage';
import { Toy } from './toy';

// This player has no input surface, session, timers or audio of its own.
// Reconstruct the poses with the same puppets. Compress the waits between
// jobs, preserving which friend led and roughly how soon the other replied.
export function playShow(ctx:Ctx,show:Keepsake) {
  const canvas=h('canvas',{width:1280,height:800});
  const scene=h('div',{style:{position:'absolute',width:'1280px',height:'800px',
    transform:'scale(.8)',transformOrigin:'top left',pointerEvents:'none'}},canvas);
  const box=h('div',{style:{position:'relative',overflow:'hidden',width:'1024px',height:'640px',
    borderRadius:'36px',background:'#342653'}},scene);
  const close=h('button',{class:'b','data-test':'replay-close'},'Close');
  const again=h('button',{class:'b','data-test':'replay-again'},'Watch again');
  again.style.display='none';
  const panel=h('div',{class:'gu','data-test':'screening',style:{display:'grid',placeItems:'center',
    background:'#241839',padding:'16px',zIndex:70}}, box,h('div',{class:'row'},again,close));
  ctx.root.append(panel);
  close.focus();
  let alive=true,raf=0;
  const pocket=show.end==='pocket';
  const friends=pocket?(show.leftDot?[DOT,ZIG]:[ZIG,DOT]):[DOT];
  const actors=friends.map((kind,i)=>{
    const a=new Creature(kind,pocket?264:160);
    stand(a.el,pocket?(i?1015:265):800,pocket?704:459);
    if(!pocket)a.el.style.filter='brightness(.25) sepia(.6) hue-rotate(260deg)';
    a.flip(!!i);scene.append(a.el);
    return a;
  });
  const off=ctx.onEnd(stop);
  function stop(){
    if(!alive)return;
    alive=false;off();cancelAnimationFrame(raf);
    actors.forEach(a=>a.destroy());panel.remove();
  }
  close.onclick=stop;
  const image=new Image();
  image.src='art/moonbeach.webp';
  image.decode().then(()=>{
    if(!alive)return;
    const bg=beach(image),p=new Paint(canvas);
    function start(){
      cancelAnimationFrame(raf);
      again.style.display='none';panel.dataset.playing='yes';
      const toy=new Toy(()=>{},false),boat=new Boat();
      let dance:Dance|undefined;
      const events:{at:number;run:()=>void}[]=[];
      const at=(time:number,run:()=>void)=>events.push({at:time,run});
      actors.forEach(a=>{a.el.style.display='';a.setMood('happy');});
      let speed=1;
      if(show.end==='pocket'){
        const lift=(side:number)=>{
          boat.tip(side);
          actors[side===1?0:1].act('jump',620);
        };
        const small=.86+.19*show.wait, big=small+2.1+.19*show.pause;
        at(.42,()=>lift(show.first));
        at(small,()=>{lift(-show.first);boat.toss(toy.time,false);});
        at(small+1.69,()=>lift(show.last));
        at(big,()=>{lift(-show.last);boat.toss(toy.time,true);});
        at(big+1.96,()=>{boat.find(toy.time);actors.forEach(a=>a.setMood('joy'));});
        at(big+2.84,()=>actors[0].act('nod'));
        at(big+3.22,()=>actors[1].act('nod'));
      }else{
        speed=1.54;
        at(.18,()=>{toy.swim(32*show.light);toy.tap(show.first);});
        at(.56,()=>{toy.tap(show.first==='fish'?'crab':'fish');actors[0].act('jump');});
        if(show.flip) at(1.42,()=>toy.flick(show.flip<0?0:1280));
      }
      let next=0,last=performance.now(),elapsed=0;
      function frame(now:number){
        if(!alive)return;
        let dt=Math.min(.08,Math.max(0,(now-last)/1000));last=now;elapsed+=dt;
        const motion=dt;
        dt*=speed;
        while(dt>0){
          const step=Math.min(1/120,dt);
          while(next<events.length && toy.time>=events[next].at)events[next++].run();
          if(pocket || dance)toy.time+=step;
          else toy.step(step);
          if(show.end==='shadow' && !dance && toy.launches && toy.phase==='ready'){
            dance=new Dance(()=>{});
            actors[0].el.style.display='none';
          }
          if(dance && show.end==='shadow'){
            dance.step(step);
            if(dance.waiting){
              const copy=dance.beat==='copy';
              const lead=copy?show.lead:show.jump;
              if(dance.lead===undefined)dance.tap(lead);
              if(dance.age>.12+.14*(copy?show.answer:show.gather))dance.tap(lead?0:1);
            }
          }
          dt-=step;
        }
        if(pocket){
          p.c.drawImage(image,0,0,1280,800);
          p.halo(640,678,420,'#ffdb9a',85);
          boat.draw(p,toy,Math.min(.04,motion));
        }else draw(p,bg,toy,dance);
        panel.dataset.pose=dance?.beat??(pocket?'boat':toy.phase);
        if(elapsed<9.65 && !(dance?.beat==='done' && dance.age>.54))
          raf=requestAnimationFrame(frame);
        else {again.style.display='';panel.dataset.playing='no';}
      }
      raf=requestAnimationFrame(frame);
    }
    again.onclick=start;start();
  }).catch(()=>{if(alive)box.replaceChildren(h('p',{style:{color:'white'}},'Please close and try again.'));});
}
