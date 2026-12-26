import { h,place } from '../core/dom';
import type { Ctx } from '../core/scene';
import type { Creature } from '../chars/creature';
import { Paint } from './paint';
import { crab,hat } from './puppets';
import { Toy,arc,wave } from './toy';

// A small callback on the island itself. Follows the same touch as
// the friend underneath it, leaving the boat and buggy unobstructed.
export function souvenir(ctx:Ctx, friends:Creature[], ending:string) {
  const big=ending==='shadow', friend=friends[big?0:1];
  const canvas=h('canvas',{width:260,height:310,style:{pointerEvents:'none',zIndex:5}});
  place(canvas,(big?275:1005)-130,285);
  ctx.root.append(canvas);
  const p=new Paint(canvas), toy=new Toy(()=>{});
  const start=performance.now();
  let at=-10, raf=0;
  const touch=place(h('button',{class:'tappable','data-test':'souvenir','aria-label':'Dancing hat'}),
    (big?275:1005)-76,368,152,124);
  touch.style.zIndex='6';
  ctx.root.append(touch);
  ctx.on(friend.el,()=>{at=toy.time;});
  ctx.on(touch,()=>{at=toy.time;friend.act(big?'jump':'spin',700);});
  function frame(ms:number){
    if(!ctx.alive)return;
    toy.time=(ms-start)/1000;
    const t=toy.time-at, jump=arc(t/.77), bob=Math.sin(toy.time*3);
    p.c.clearRect(0,0,260,310);
    p.at(130,(big?197:138)-jump*62+3*bob,bob*.065+.21*wave(t-.76));
    if(!big){
      const a=toy.crab();
      p.at(13*bob,-7-51*arc((t-.13)/.61),-.1*bob,.39);
      p.c.translate(-a.x,-a.y);crab(p,toy);p.end();
    }
    hat(p,toy,false,{x:0,y:0,size:big?.91:.7,angle:(big?-.18:Math.PI)+jump*.36,flex:wave(t-.77)});
    p.end();
    raf=requestAnimationFrame(frame);
  }
  raf=requestAnimationFrame(frame);
  ctx.onEnd(()=>cancelAnimationFrame(raf));
}
