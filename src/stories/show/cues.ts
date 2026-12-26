import { h, place } from '../../core/dom';
import { Paint } from '../../show/paint';
import { crab, fish, hat } from '../../show/puppets';
import { Toy } from '../../show/toy';

export function picture(kind:string, size=110) {
  const c=h('canvas',{width:240,height:220,style:{width:size+'px',height:size*.92+'px'}});
  const p=new Paint(c), toy=new Toy(()=>{});
  p.at(120,110);
  if(kind==='fish'){
    p.at(-155,-385,0,.68);
    fish(p,toy);
    p.end();
  } else if(kind==='hat'){
    hat(p,toy,false,{x:0,y:38,angle:-.18,size:1.08,flex:0});
    p.oval(-30,75,13,18,'#392543');p.oval(24,75,13,18,'#392543');
  } else {
    const shade=kind==='shadow';
    if(shade) p.path('M-112 -93 Q0 -70 112 -93 L110 94 H-110Z','#ffc76c','#8c4c69',6);
    if(kind==='rush') {
      for(const s of [-1,1]){
        p.at(0,0,0,s,1);
        p.path('M0 -88 H110 V95 H35 L82 24Z','#bc3765');
        p.line('M9 1 H62 L36 -22 M62 1 L36 25','#542050',12);
        p.end();
      }
    } else {
      const u=kind==='pocket'?.49:.79;
      if(kind==='pocket') hat(p,toy,false,{x:0,y:11,angle:Math.PI,size:1,flex:0});
      p.at(-779*u,(kind==='pocket'?9:45)-697*u,0,u);
      crab(p,toy,shade);
      p.end();
      if(kind==='crab') p.line('M0 -55 V-98 M-26 -73 L0 -98 L26 -73','#613888',11);
    }
  }
  p.end();
  return c;
}

export function button(id:string,x:number,y:number,icon:HTMLElement){
  const b=h('button',{class:'tappable nudge','data-test':id},icon);
  place(b,x-79,y-79,158,158);
  Object.assign(b.style,{background:'#fff9e5',border:'7px solid white',borderRadius:'50%',boxShadow:'0 6px 0 #633a64,0 0 0 6px #ffc646',zIndex:12});
  return b;
}
