import {h,place} from '../core/dom';
import {type Ctx,go} from '../core/scene';
import {session,save,timeLeft,persist,type Greeting,type HutGroup} from '../core/store';
import {caption,hush} from '../core/voice';
import {sfx,unlockAudio} from '../core/sfx';
import {Paint} from './paint';
import {Toy} from './toy';
import {paintHut,type HutView} from './hut-art';

type Side=0|1;
const group=():HutGroup=>session.players.length===2?'both':session.players[0].id;
export function edition(){
  const end=session.players[0].tales?.show?.end;
  return (end==='shadow'||end==='pocket') && session.players.every(p=>
    p.tales?.show?.end===end && Number.isFinite(p.tales.show.t))?end:'new';
}
function view():HutView{
  return {edition:edition(),time:0,phase:save.hut?.[group()]?'windows':'door',
    tilt:-10,wind:-10,tipAgain:-10,tugAgain:-10,walk:-10,knocks:[-10,-10],hint:-1,answered:-10};
}
function beats(g: Greeting|undefined,run:(time:number,i:Side)=>void){
  if(g?.lead===undefined)return;
  let at=.34;
  for(const i of [g.lead,g.lead?0:1] as const){
    run(at,i);
    for(const gap of g.gaps){at+=gap*.2;run(at,i);}
    at+=.65;
  }
}

// A small working version of the same hut on the beach. It never blocks
// a story choice or starts a second voice over the island welcome.
export function hutOnBeach(ctx:Ctx,enter:()=>void){
  const s=view(),t=new Toy(()=>{});
  const c=h('canvas',{width:600,height:398,style:{width:'100%',height:'100%',pointerEvents:'none'}});
  const b=h('button',{class:'tappable','data-test':'hat-hut','aria-label':'Hat Hut'},c);
  place(b,8,254,367,244);
  b.style.zIndex='5';
  ctx.root.append(b);
  ctx.on(b,enter);
  const p=new Paint(c),start=performance.now();
  const knocks:[number,Side][]=[];
  beats(save.hut?.[group()],(at,i)=>knocks.push([at,i]));
  let raf=0,last=0;
  function draw(now:number){
    if(!ctx.alive)return;
    raf=requestAnimationFrame(draw);
    if(now-last<50)return;
    last=now;
    s.time=(now-start)/1000;
    while(knocks.length && s.time>=knocks[0][0]){
      const [at,i]=knocks.shift()!;s.knocks[i]=at;
    }
    p.c.clearRect(0,0,600,398);p.at(-15,-2,0,.49);
    paintHut(p,t,s,true);p.end();
  }
  raf=requestAnimationFrame(draw);ctx.onEnd(()=>cancelAnimationFrame(raf));
}

export async function hatHut(ctx:Ctx){
  if(!session.active)return go('start');
  if(timeLeft()<=0)return go('ending');
  const image=new Image();image.src='art/island.webp';await image.decode();ctx.check();
  const canvas=h('canvas',{width:1280,height:800,'data-test':'hut'});
  ctx.root.append(canvas);
  const s=view(), t=new Toy(()=>{}),p=new Paint(canvas),key=group();
  const solo=session.players.length===1;
  let last=performance.now(),raf=0,idle=0,prompt='',walkAt=0,firstAt=0;
  let leader:Side|undefined;
  let rhythm:number[]=[];
  const echo:[number,Side][]=[];
  beats(save.hut?.[key],(at,i)=>echo.push([at,i]));
  const saveDoor=(g:Greeting)=>{
    (save.hut??={})[key]=g;
    persist();
  };
  function sound(i:Side){
    s.knocks[i]=s.time;
    if(i)sfx.pop();else sfx.knock();
  }
  function knock(i:Side){
    echo.length=0;
    if(leader===undefined){
      leader=i;rhythm=[];sound(i);
    }else if(i===leader){
      const diff=s.time-s.knocks[i];
      if(diff<.12)return;
      rhythm.push(Math.max(1,Math.min(3,Math.round(diff/.2))));
      rhythm=rhythm.slice(-2);sound(i);
    }else{
      saveDoor({v:1,lead:leader,gaps:rhythm.slice()});
      sound(i);
      let at=s.time;
      for(const gap of rhythm){at+=gap*.2;echo.push([at,i]);}
      s.answered=at;leader=undefined;
    }
  }
  function act(i:Side){
    if(s.phase==='windows'){knock(i);return;}
    if(s.phase!=='door')return;
    if(s.tilt<0 && s.wind<0)firstAt=s.time;
    if(i===0){
      if(s.tilt<0)s.tilt=0;else s.tipAgain=s.time;
      sfx.boing();
    }else{
      if(s.wind<0)s.wind=0;else s.tugAgain=s.time;
      sfx.plop();
    }
    if(s.tilt>=0 && s.wind>=0){
      s.phase='through';
      walkAt=s.time+Math.max(.76-s.tilt,.95-s.wind,.18);
    }
  }
  function retry(){
    if(s.phase!=='windows')return;
    echo.length=0;leader=undefined;rhythm=[];
    Object.assign(s,view(),{time:s.time,phase:'door'});
    sfx.pop();
  }
  function target(name:string,label:string,x:number,y:number,w:number,height:number,press:()=>void){
    const el=h('button',{class:'tappable','aria-label':label,'data-test':name});
    place(el,x,y,w,height);
    const fire=()=>{
      if(!ctx.alive)return;
      unlockAudio();idle=s.time;s.hint=-1;
      if(!session.warned){hush();caption(null);}
      press();
      if(ctx.alive)paint();
    };
    ctx.on(el,fire);el.onclick=e=>{if(!e.detail)fire();};ctx.root.append(el);
    return el;
  }
  const left=target('hut-brim','Tip the hat',96,238,602,490,()=>act(0));
  const right=target('hut-line','Wind up the socks',698,230,570,498,()=>act(1));
  const socks=target('hut-socks','Lift the washing',298,348,403,126,()=>act(1));
  // The returning passenger sits between two socks, in front of the line target.
  const passenger=s.edition==='pocket'?target('hut-passenger','Little Crab',411,368,167,147,()=>act(0)):undefined;
  const windows=([0,1] as const).map(i=>target('hut-window-'+i,i?'Dot’s window':'Zig’s window',
    i?640:180,258,460,436,()=>act(i)));
  const sock=target('hut-again','Pull the sock',512,54,256,206,retry);
  const back=target('hut-back','Back to the island',18,17,136,124,()=>go('island'));
  back.style.borderRadius='50%';back.style.background='#fff9e5';back.style.boxShadow='0 6px #633a64';
  back.innerHTML='<svg width="74" height="74" viewBox="0 0 80 80"><path d="M66 40H14L38 16M14 40L38 64" fill="none" stroke="#176c6c" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function paint(){
    p.c.drawImage(image,0,0,1280,800);
    p.halo(640,634,608,'#fff1b2b3',154);
    paintHut(p,t,s);
    left.hidden=right.hidden=s.phase!=='door';
    socks.hidden=right.hidden || s.wind>=0;
    if(passenger)passenger.hidden=left.hidden || s.tilt>=0;
    for(const w of windows)w.hidden=s.phase!=='windows';
    sock.hidden=windows[0].hidden;
    Object.assign(canvas.dataset,{phase:s.phase,brim:String(s.tilt>=0),line:String(s.wind>=0),leader:leader??'',
      edition:s.edition,echo:echo.length});
  }
  function frame(now:number){
    if(!ctx.alive)return;
    if(timeLeft()<=0)return go('ending');
    const dt=Math.min(.08,Math.max(0,(now-last)/1000));last=now;
    s.time+=dt;
    if(s.tilt>=0)s.tilt+=dt;
    if(s.wind>=0)s.wind+=dt;
    if(s.phase==='through'){
      const prev=s.walk;
      s.walk=s.time-walkAt;
      for(const [at,play] of [[.17,sfx.knock],[.47,sfx.knock],[1.21,sfx.moonhop],[1.82,sfx.pop]] as const)
        if(prev<at && s.walk>=at)play();
      if(s.walk>=2.12){
        s.phase='windows';idle=s.time;
        if(!save.hut?.[key])saveDoor({v:1,gaps:[]});
      }
    }
    while(echo.length && echo[0][0]<=s.time)sound(echo.shift()![1]);
    if(timeLeft()<120000 && !session.warned){session.warned=true;ctx.tell('hub.warn');}
    const alone=s.tilt>=0 || s.wind>=0;
    if(solo && s.phase==='door' && alone && s.time-firstAt>8)act(s.tilt<0?0:1);
    if(solo && s.phase==='windows' && leader!==undefined && s.time-idle>8)knock(leader?0:1);
    if(!session.warned && s.phase!=='through'){
      const quiet=s.time-idle;
      const hint=s.phase==='windows'?(leader!==undefined?'reply':s.answered>=0?'sock':'hello'):
        s.tilt>=0?'windLine':s.wind>=0?'liftBrim':quiet<5?'hut':quiet<11?'liftBrim':'windLine';
      s.hint=quiet>1.45 && s.phase==='windows' ? (leader!==undefined ? 1-leader :
        hint==='sock' && quiet>4?2:Math.floor(quiet/1.2)%2) : -1;
      if(hint!==prompt && quiet>(hint==='hut'?.55:hint==='sock'?5:1.65)){
        prompt=hint;ctx.tell('ls.'+hint);
      }
    }
    paint();raf=requestAnimationFrame(frame);
  }
  ctx.onEnd(()=>cancelAnimationFrame(raf));frame(last);
}
