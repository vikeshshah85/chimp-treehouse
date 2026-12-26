import { Paint } from './paint';
import type { Dance } from './dance';
import { cloth } from './beach';
import { crab, fish, hat, zig } from './puppets';
import { arc, bell, clamp, floor, smooth, Toy, zigX, type Role } from './toy';

const sail = new Path2D(cloth);
const outside = new Path2D(cloth);
outside.rect(0,0,1280,800);
export function projection(toy: Toy) {
  const { bulbX, bulbY } = toy.fish;
  const c = toy.crab();
  // The lamp pitches down with the jump. Keep the crown on the canvas
  // while it is worn, then allow the flying hat to leave by the top.
  const scale = (1.035 + .54 * toy.light) * (1 - .24 * c.lift);
  return { scale, x: 515 + (c.x - 779) * scale - .54 * (bulbX-405), y: 458 - (bulbY - 506) * .03 };
}

function shadow(p: Paint, toy: Toy) {
  const f = toy.fish, a = toy.crab();
  const { x,y,scale } = projection(toy);
  p.at(0,0);
  p.c.clip(sail);
  p.halo(x,y-147,357+101*toy.light,'#fffad5');
  p.halo(x,y-138,210,'#ffffeec7');
  const g = p.c.createLinearGradient(f.bulbX,f.bulbY,x,213);
  g.addColorStop(0,'#fff9ab6b');
  g.addColorStop(1,'#fff7bf00');
  p.path(`M${f.bulbX} ${f.bulbY} L${x-315} 161 H${x+338}Z`,g);
  p.oval(x, y+1, 105*scale, 6*scale, '#89445b42');
  p.at(x,y,0,scale);
  // Sweep the beam sideways as the fish swims.
  p.c.transform(1,0,(f.bulbY - 496)*.0025,1,0,0);
  p.c.translate(-a.x,-floor + 50*a.lift*toy.light);
  crab(p,toy,true);
  p.c.globalAlpha *= 1 - smooth((toy.hat.x-815)/142);
  if (p.c.globalAlpha) hat(p,toy,true);
  // The cone is translucent, brightest where it leaves the bulb.
  p.end();
  p.end();
  p.at(0,0);
  p.c.clip(outside, 'evenodd');
  const cone = p.c.createLinearGradient(f.bulbX, f.bulbY, f.bulbX, f.bulbY-160);
  cone.addColorStop(0,'#fff9ab87');
  cone.addColorStop(1,'#fff7bf00');
  p.path(`M${f.bulbX} ${f.bulbY} l-110 -160 h280Z`,cone);
  p.end();
}

function ripples(p: Paint, x: number, y: number, t: number, size: number) {
  p.at(x,y,0,size,size*.14);
  for(let i=0;i<3;i++) {
    const u=(t*.6+i/3)%1;
    p.c.globalAlpha=.72*bell(u);
    p.c.strokeStyle = '#fffcda';
    p.c.lineWidth = 6;
    p.c.beginPath();
    p.c.arc(0,0,70 + 108*u,.14+i*.5,2.85+i*.5);
    p.c.stroke();
  }
  p.end();
}
function splash(p: Paint, x: number, y: number, age: number, size: number) {
  const u = age/.53;
  if (u<0 || u>1) return;
  for(let i=0;i<10;i++) {
    const s=i%2 ? 1 : -1;
    const dx=(47+i*9)*u+51;
    const dy=arc(u)*(22+(i*31)%68);
    p.oval(x+s*dx*size,y-dy*size,5*size*(1-u),10*size*(1-u),'#cfffff',s*(1-2*u));
  }
}
function nudge(p: Paint, toy: Toy, role: Role, x: number, y: number) {
  const t = toy.time, active = toy.missing === role;
  const age = t-toy.last[role];
  const hint = active ? toy.hint : (!toy.missing && toy.phase==='ready' && toy.idle>1 ? .8 : 0);
  const pulse = age < .38 ? 1-age/.38 : hint * bell(((t+(role==='fish'?0:1))%3.7)/1.3);
  if (!pulse) return;
  p.at(x,y,0,1,.34);
  p.c.globalAlpha=pulse;
  p.c.strokeStyle='#fffbc4';
  p.c.lineWidth=9;
  p.c.beginPath();
  p.c.ellipse(0,0,150+20*(1-pulse),123+18*(1-pulse),0,0,2*Math.PI);
  p.c.stroke();
  p.end();
  if (active && hint > .1) {
    p.at(x,y-222+10*Math.sin(t*8),0,hint);
    p.path('M-22 -9 Q-29 -17 -18 -19 L0 -5 L19 -19 Q32 -18 23 -7 L5 11 Q0 16 -5 11Z','#fff6bd','#7f4f75',4);
    p.end();
  }
}

export function draw(p: Paint, bg: HTMLCanvasElement, toy: Toy, dance?: Dance) {
  const t = toy.time, f = toy.fish, a = toy.crab(), h = toy.hat;
  const zoom=dance?.zoom??0;
  p.at(640,400,0,1+.48*zoom);
  p.c.translate(-640+85*zoom,-400+105*zoom);
  p.c.drawImage(bg,0,0);
  if (zoom<1) {
    p.at(0,0);
    p.c.globalAlpha=1-smooth(zoom*2.5);
    shadow(p,toy);
    p.end();
  }
  if(dance) {
    p.at(0,0);
    p.c.clip(sail);
    dance.draw(p);
    p.end();
    // The front row has one spectator. Little Crab copies the big leap
    // a beat late and nearly bumps the bottom seam.
    if(zoom>.74) {
      const hop=dance.beat==='leap'?dance.age-.45:3;
      const c=toy.crab(hop);
      const y=545+67*(1-smooth((zoom-.74)/.26));
      p.oval(555,y,53,7,'#73345745');
      p.at(555,y,0,.43);
      p.c.translate(-c.x,-floor);
      crab(p,toy,false,true,hop);
      p.end();
    }
  }
  if(zoom===1) {p.end();return;}
  p.c.globalAlpha=1-zoom;
  // Loose grains catch the beam, bubbles rise with the fish.
  for(let i=0;i<18;i++) {
    const u = (t*.18 + i*.37)%1;
    p.star(f.bulbX + (142+227*Math.sin(i*8))*u, f.bulbY-333*u, 4*bell(u), '#fffad4',i+u);
  }
  // The moving shapes reflect in the shallows.
  for (let i=0;i<16;i++) {
    const u=i/16,dx=11*Math.sin(i*6.7+t*3);
    p.oval(zigX+dx,704+5*i,60*(1-u)+8,2,'#75ffd745');
    p.oval(a.x-dx,710+4*i,85*(1-u)+7,2,'#ff97845c');
    p.oval(f.x+dx,693+5*i,62*(1-u)+7,2,'#ffe38a66');
  }
  p.halo(f.x+35,692,227,'#ffbd54bd',67);
  p.halo(f.bulbX,710,54,'#fffdb2bd',98);
  p.halo(a.x,floor+6,164,'#fa7274a8',66);
  p.oval(zigX,floor,107,17,'#39285569');
  p.oval(a.x,floor,105-35*a.lift,16-4*a.lift,'#55265078');
  p.oval(f.x,693,97,12,'#98406750');
  ripples(p,f.x,690,t,1.02);
  ripples(p,a.x,floor,t+.35,1);
  if(!dance) {
    nudge(p,toy,'fish',f.x,686);
    nudge(p,toy,'crab',a.x,686);
  }
  splash(p,a.x,floor,toy.jump-1.02,1);
  splash(p,a.x,floor,toy.jump-.34,.65);
  for (let i=0; i<6; i++) {
    const u = ((t - toy.last.fish)*.96 + i*.16)%1;
    const r = bell(u)*(i%3*3+6);
    const x = f.x + 72 + 82*u + 14*Math.sin(12*u+i), y = f.y+10-145*u*u;
    p.oval(x,y,r,r,'#fffaddaa');
    p.oval(x+1,y+1,.73*r,.73*r,'#fab854');
    p.oval(x-r*.36,y-r*.41,.26*r,.26*r,'white');
  }
  fish(p,toy);
  zig(p,toy);
  crab(p,toy);
  hat(p,toy);
  if (toy.phase==='toss' || toy.phase==='return') {
    for (let i=0;i<6;i++) {
      const u=(toy.age*1.9+i*.19)%1;
      p.star(h.x+(toy.phase==='toss'?-1:1)*146*u,h.y+(57*Math.sin(i*73)+62)*u,9*bell(u),'#fff7ad',u);
    }
  }
  // A little stowaway pops out of the water and copies the big one's knees.
  const emerge = smooth((t-2.1)/.8);
  const b = toy.crab(toy.jump-.32);
  const bx = 558+ .36*(b.x-779), by=754;
  p.oval(558,by,52,7,'#3e427758');
  ripples(p,558,by,t,.45);
  p.at(bx,by+(1-emerge)*52,0,.39);
  p.c.beginPath();
  p.c.rect(-200,-390,400,390-(1-emerge)*145);
  p.c.clip();
  p.c.translate(-b.x,-floor);
  crab(p,toy,false,true);
  p.end();
  splash(p,bx,by,toy.jump-1.34,.4);
  p.end();
}
