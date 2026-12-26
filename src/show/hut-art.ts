import { Paint } from './paint';
import { friend } from './friends';
import { crab,hat } from './puppets';
import { Toy,arc,bell,mix,smooth,wave } from './toy';

export type Edition='new'|'shadow'|'pocket';
export type Stage='door'|'through'|'windows';
export type HutView={
  edition:Edition; phase:Stage; time:number; tilt:number; wind:number; walk:number;
  knocks:number[]; tipAgain:number; tugAgain:number; hint:number; answered:number;
};
const wood='#783b3c', plum='#532d48', sea='#17697a', white='#fff5d5';
const {sin,cos,PI}=Math;

function sock(p:Paint,x:number,y:number,colour:string,angle:number,size=1){
  p.at(x,y,angle,size);
  p.path('M-21 -4 H21 V40 Q55 37 53 61 Q50 83 6 79 Q-21 77 -21 49Z',colour,plum,5);
  p.path('M-22 51 Q-3 51 -4 73 Q-22 69 -22 51 M34 43 Q62 49 45 70 L27 48Z',white);
  p.line('M-18 17 H18 M-18 27 H18',white,5);
  p.path('M-23 -6 H23 V9 H-23Z',colour,plum,4);
  p.end();
}

function house(p:Paint,roof:number) {
  p.oval(640,696,433,38,'#8b4d5a55');
  p.path('M299 226 H981 V670 H299Z',p.grad(235,675,'#248a9c','#72d7bf','#38aaa9'),sea,9);
  for(let i=0;i<14;i++){
    const x=304+i*48;
    p.line(`M${x} 232 v426`,'#286f7a75',6);p.line(`M${x+5} 230 v412`,'#a3ebc76b',4);
    p.oval(x+25,632,5,5,sea);
  }
  p.path('M271 649 H1009 L1042 688 H238Z','#bf7242',wood,7);
  p.line('M275 662 H1003','#ffd07c',13);
  p.path('M451 657 V258 Q641 166 829 258 V657',p.grad(205,659,'#211938','#583449','#b76651'),wood,5);
  for(const x of [445,835]){
    p.line(`M${x} 256 V649`,wood,43);
    p.line(`M${x} 257 V650`,'#ffc567',31);
    p.line(`M${x-7} 267 V641`,'#fff5a5',6);
  }
  p.at(640,0);
  p.c.translate(0,-roof);
  p.path('M-368 237 Q-195 49 0 72 Q212 45 368 237Z','#ff884b',wood,9);
  p.path('M-402 238 Q-260 70 0 83 Q247 67 402 238 Q211 203 0 219 Q-207 206 -402 238Z',
    p.grad(80,240,'#ffcc69','#ff7550','#c54453'),wood,9);
  for(let j=-4;j<=4;j++){
    const x=j*75;
    p.line(`M${x*.76} ${117+x*x*.00072} Q${x*.87} 182 ${x} 217`,'#a644456c',7);
  }
  p.path('M-399 225 Q0 188 399 225 L403 248 H-403Z','#ffb34c',wood,8);
  for(let i=-5;i<=5;i++){
    const x=i*71;
    p.path(`M${x-36} 236 H${x+36} V251 q-32 47 -72 0Z`,i%2?'#fb7663':white,wood,4);
  }
  p.oval(0,163,83,82,wood);p.oval(0,163,76,75,'#ffcd6a');
  p.oval(0,163,62,60,'#402746');
  for(let i=0;i<8;i++)p.oval(70*cos(i*PI/4),163+69*sin(i*PI/4),4,4,wood);
  p.end();
}

function wheel(p:Paint,spin:number){
  p.at(971,486,spin);
  p.oval(0,0,69,69,wood);p.oval(0,0,60,60,'#fdba4b');p.oval(0,0,48,48,sea);
  for(let i=0;i<4;i++){
    p.at(0,0,i*PI/4);p.line('M-51 0 H51','#ffd976',9);p.end();
  }
  p.oval(0,0,18,18,wood);p.oval(0,0,11,11,white);
  p.oval(52,0,20,20,wood);p.oval(52,-3,15,15,'#fc674b');
  p.end();
}

function little(p:Paint,t:Toy,x:number,y:number,scale:number,angle=0){
  const a=t.crab();
  p.at(x,y,angle,scale);p.c.translate(-a.x,-a.y);crab(p,t);p.end();
}
function sunhat(p:Paint,t:Toy,x:number,y:number,size:number,angle:number,flex:number,plain:boolean) {
  if(!plain){hat(p,t,false,{x,y,size,angle,flex});return;}
  p.at(x,y,angle,size,size*(1-.14*flex));
  p.path('M-60 3 Q-67 -79 0 -78 Q67 -79 60 3Z',p.grad(-80,0,'#fff199','#ffac35'),wood,5);
  p.line('M-58 -17 Q0 -5 58 -17','#e95b57',14);
  p.path(`M-103 0 Q0 -16 103 0 Q123 ${29+9*flex} 8 18 Q-120 28 -103 0Z`,'#ffd45b',wood,5);
  p.star(-38,-26,15,white,.3);p.end();
}

function windowPair(p:Paint,s:HutView,t:Toy,rise:number){
  const time=s.time;
  for(const i of [0,1]){
    const side=i?1:-1, age=time-s.knocks[i];
    const tap=bell(age/.53),jig=wave(age,21);
    p.at(640+side*171,455,0,rise);
    p.path('M-137 103 V-103 Q0 -182 137 -103 V103Z','#ffd279',wood,9);
    p.path('M-120 82 V-89 Q0 -154 120 -89 V82Z',p.grad(-137,80,'#4b2b57','#c35857'),wood,5);
    p.c.save();p.c.clip(new Path2D('M-120 82 V-89 Q0 -154 120 -89 V82Z'));
    if(s.edition==='shadow') {
      p.path('M-120 -173 H120 V90 H-120Z','#ffdda0');
      p.star(-83,-74,13,white,time);
    }
    const skip=s.edition==='shadow'?bell((time-s.answered-.18-i*.17)/.56):0;
    friend(p,i?'dot':'zig',0,133-51*tap-42*skip,1.01,{lean:side*(.12-.25*tap+.12*jig-.25*skip),gaze:-side,
      ears:.48*jig,blink:(time+i*.42)%3.62<.12,left:i?.22+.65*tap:.24+.62*skip,right:i?.32+.56*skip:.22+.65*tap,
      mood:tap>.28?'laugh':undefined});
    p.c.restore();
    // Echoing knock arcs remain visible when the game is muted.
    if(tap>0){
      for(const j of [0,1]){
        p.at(-side*(63+j*19),-43,0,-side,1);
        p.line('M0 -21 Q17 0 0 21',white,4+4*tap);p.end();
      }
    }
    p.line('M-139 94 H139',wood,32);p.line('M-139 90 H139','#fff1a8',19);
    if(s.hint===i){
      p.line('M-110 90 H110','#fffce8',10+6*sin(time*6));
      p.path('M-22 142 L0 120 L22 142 L0 135Z',white,wood,4);
    }
    if(tap>0)for(let k=0;k<3;k++)p.star(side*(104+20*k),-78+35*k,14*tap,white,time+k);
    p.end();
  }
  if(s.edition==='pocket'){
    p.at(640,623,.11*sin(time*5),.84);
    hat(p,t,false,{x:0,y:0,size:.76,angle:PI,flex:.03});p.end();
  }
}

export function paintHut(p:Paint,t:Toy,s:HutView,small=false){
  const now=t.time=s.time;
  const pocket=s.edition==='pocket', done=s.phase==='windows';
  const age=done?8:s.walk, step=smooth(age/.86);
  // They arrive, brake, then the brim springs loose against the rafters.
  const pop=age-1.21, reveal=smooth((pop-.32)/.49);
  const spring=smooth((pop+.21)/.21), shut=smooth((pop-.29)/.27);
  const roof=63*arc(pop/.63)+23*wave(pop-.63);
  const reply=arc((now-s.answered)/.6);
  house(p,roof+reply*19);
  const tilt=smooth(s.tilt/.78), wind=smooth(s.wind/.91);
  if(shut<1){
    p.at(0,0);
    const repeat=wave(now-s.tipAgain),windMore=wave(now-s.tugAgain);
    const bob=sin(9*now);
    const jump=arc((s.tilt-.05)/.53)+bell((now-s.tipAgain)/.52);
    const sway=sin(5*now);
    const hatX=640-86*tilt+86*step;
    const hatY=530-74*tilt+12*bob*(1-tilt)+18*repeat-104*spring+74*smooth(pop/.3)-14*wave(pop);
    const angle=(1-spring)*((pocket?PI:0)+(pocket?-1:1)*1.425*tilt+.042*sway+.15*repeat+.12*wave(s.tilt-.77))+.12*wave(pop);
    const zigX=640-185*tilt+126*step;
    const foot=age<0 ? bob : sin(PI*2*smooth(age/.68));
    p.oval(640,677,213,24,'#6a314c59');
    friend(p,'zig',zigX,673-51*step-21*Math.abs(foot),1.18-.45*step,{
      stride:foot,bend:.33*bell((age-.76)/.38),mood:tilt>.45?'surprise':undefined,look:-1,gaze:1,right:.85,
      left:.73,lean:.12*sway,ears:.6*repeat});
    const size=(2.74-.88*tilt)*(1-.36*step)+.4*spring;
    if(pocket && s.tilt<.14)little(p,t,504,483+12*bob-180*jump,.73,.15*sway);
    sunhat(p,t,hatX,hatY,size,angle,.1*bob+wave(s.tilt-.68)+.34*repeat+.7*wave(pop),s.edition==='new');
    const cx=mix(pocket?504:300,300,tilt)+62*(pocket?0:jump)+299*step;
    p.oval(cx,687,93,11,'#89393d4a');
    if(!pocket || s.tilt>=.14)little(p,t,cx,mix(pocket?483:674,674,tilt)-(pocket?182:112)*jump-226*step-87*arc(age/.86),
      (.77-(pocket?.15*(1-tilt):0))*(1-.45*step),-.14*sway-.4*jump+(pocket?PI*step:0));
    const cranking=bell(s.wind/.97)+bell((now-s.tugAgain)/.77);
    const run=smooth((age-.13)/.85), rush=sin(run*PI*4);
    const dx=1143-420*run;
    p.oval(dx,685-65*run,110-55*run,20-9*run,'#7d444747');
    friend(p,'dot',dx,681-59*run-24*Math.abs(rush),1.35-.64*run,{
      left:.65+.26*cranking,right:.18+.36*cranking+.64*run,stride:rush,
      lean:-.09+.11*sway*cranking-.13*windMore-.3*bell(run),ears:.31*windMore+.24*rush,blink:now%3.8<.13,
      gaze:-1,look:-.55,mood:wind>.85?'laugh':undefined});
    p.at(0,0);
    p.c.globalAlpha=1-smooth((age-.18)/.52);
    const hookX=312+658*wind,hookY=369-60*wind;
    p.oval(304,366,17,17,wood);p.oval(304,364,11,11,'#f7e497');
    const line=`M${hookX} ${hookY} Q${(hookX+995)/2} ${450-120*wind} 995 360 L970 484`;
    p.line(line,wood,11);p.line(line,'#fff2aa',5);
    for(let i=0;i<3;i++){
      if(i===1 && age>0)continue;
      const u=smooth((s.wind-.12*(2-i))/.72);
      const x=mix(352+i*258,969+i*29,u);
      const y=mix(i===1?405:383,304+17*i,u)+71*bell(u);
      const flutter=.13*sin(now*4+i)+bell(u)*.86+windMore*.55;
      sock(p,x,y,['#47d2be','#fb6062','#ffc43a'][i],flutter,1.14-.34*u);
      p.line(`M${x} ${y-9} v16`,wood,8);
    }
    wheel(p,wind*2*PI+windMore*.47);
    p.end();
    if(small===false && s.phase==='door'){
      for(const i of [0,1]){
        if(i?s.wind>=0:s.tilt>=0)continue;
        const x=i?971:295;
        const blink=.5+.5*sin(now*5+i);
        const y=(i?365:513)-12*blink;
        p.at(x,y,0,.82+blink*.14);
        p.path('M-30 -17 Q-37 -10 -29 -4 L-7 17 Q0 24 7 17 L29 -4 Q37 -11 30 -17 L0 -1Z',white,plum,5);
        p.end();
      }
    }
    p.end();
  }
  if(shut>0){
    p.at(640,254,0,1,shut);
    p.path('M-219 0 H219 V396 H-219Z','#36a6ad',sea,8);
    for(let i=-4;i<=4;i++)p.line(`M${i*49} 4 V391`,'#21798c',4);
    p.end();
  }
  if(reveal>0)windowPair(p,s,t,reveal);
  // The middle sock sails from the winch to the little round window.
  if(age>0 && pop<.44){
    const fly=smooth(age/1.65);
    sock(p,mix(998,627,fly),321-168*fly-91*arc(fly)-roof*fly*.58,'#fa595d',fly*(PI-.45),.8-.09*fly);
  }
  if(pop>.08){
    const u=smooth((pop-.08)/.36),x=640+7*sin(now*3),y=211-roof-19*reply+35*(1-u);
    if(s.hint===2) {
      for(const dir of [-1,1]){
        p.at(x+dir*99,166+11*sin(now*5),0,dir,1);
        p.path('M23 -18 L0 0 L23 18 L17 0Z',white,wood,4);
        p.end();
      }
    }
    little(p,t,x,y,.59*u,.09*sin(now*4));
    if(pop>=.44)sock(p,x-13,y-58,'#fa595d',PI-.45+.2*sin(now*4),.71*u);
    if(reply>0)for(const d of [-1,1])p.star(640+134*d,128-40*reply,19*reply,white,now);
  }
}

