import { Paint } from './paint';
import { bell, floor, mix, Toy, wave, zigX } from './toy';
import { ZIG } from '../chars/creature';

const ink = '#322043';
const red = '#b82f4d';
const shade = '#402940';
const gold = '#ffcc47';
const cream = '#fff8d3';
const dark = '#2c2461';
const { sin, cos } = Math;
const blink = (t: number) => 1 - .95 * bell((t % 4.6 - 3.1) / .155);

function eye(p: Paint, x: number, y: number, r: number, dx: number, dy: number, open: number) {
  if (open < .27) {
    p.at(x,y,0,r/20);
    p.line('M-15 3 Q0 -9 15 3',ink,5);
    p.end();
    return;
  }
  p.at(x, y, 0, r / 20, open * r / 20);
  p.oval(0, 0, 20, 23, '#fffdfa');
  p.oval(dx*6, dy*7, 13.4, 15.5, ink);
  p.oval(dx*6 - 4, dy*7 - 6, 5, 5, 'white');
  p.oval(dx*6 + 5, dy*7 + 6, 2, 2, '#8f91cd');
  p.end();
}

export function hat(p: Paint, toy: Toy, shadow = false, h = toy.hat) {
  const flex = h.flex, f = 12 * flex;
  const tip = .16 * sin(toy.time * 4) - flex * .44 + .31 * sin(h.angle);
  p.at(h.x, h.y, h.angle, h.size * (1 + .07 * flex), h.size * (1 - .15 * flex));
  const crown = 'M-72 -4 C-66 -32 -48 -91 3 -91 Q45 -93 68 -57 Q78 -41 78 -26 Q52 -49 43 -37 L67 0 Z';
  const brim = `M-99 ${3-f} Q-89 -15 -52 -13 Q24 -25 88 ${-10-f} Q113 ${-7-f} 89 ${8-f} Q36 21 -44 17 Q-102 19 -99 ${3-f}Z`;
  if (!shadow) p.oval(0, 10, 95, 14, '#34193c70');
  p.path(crown, shadow ? shade : p.grad(-89, 3, '#ae87ff', '#7653e6', '#40218f'), shadow ? shade : dark, 5);
  if (!shadow) {
    p.line('M-51 -44 Q-17 -90 25 -79', '#d5b7ff', 5);
    p.path('M-64 -28 Q-21 -43 54 -28 L63 -6 Q-7 -15 -72 -1Z', p.grad(-35, -8, '#ffb347','#ff6554'), dark, 3);
    p.line('M-55 -26 Q-21 -35 9 -31','#ffe47e', 3);
  }
  p.star(-15,-59,13,shadow ? '#ffd898' : '#fff19a',.3);
  p.star(23,-49,6,shadow ? '#ffd898' : '#ffe690');
  p.path(brim, shadow ? shade : p.grad(-15, 17, '#c7a2ff','#855dec','#5130ad'), shadow ? shade : dark, 5);
  if (!shadow) {
    p.line(`M-89 ${3-f} Q-68 -12 -6 -11 Q50 -10 85 ${-5-f}`, '#e2baff', 4);
    p.oval(-35,-19,14,14,'#753678');
    p.oval(-35,-21,12,12,gold);
    p.star(-35,-21,8,cream);
  }
  p.at(71,-41,tip);
  p.line('M0 0 Q8 16 18 19', shadow ? shade : '#d58b38', 6);
  p.oval(19,22,16,16,shadow ? shade : '#bd633e');
  if (!shadow) {
    p.oval(18,19,15,15,gold);
    p.star(14,15,8,cream);
  }
  p.end();
  p.end();
}

export function crab(p: Paint, toy: Toy, shadow = false, baby = false, jump = toy.jump - (baby ? .32 : 0)) {
  const c = toy.crab(jump);
  const { x, y, walk, body, lift, tilt, load } = c;
  const pulse = wave(toy.time - toy.last.crab);
  const shell = shadow ? shade : p.grad(-41, 40, '#ffae65','#ff5848','#d63256');
  const edge = shadow ? shade : red;
  p.at(x, y);
  for (const s of [-1, 1]) {
    p.at(0, 0, 0, s, 1);
    for (let i = 0; i < 3; i++) {
      // Feet stay on the wet sand as knees fold. Opposite tripods take turns.
      const step = sin(2 * walk + i * 2 + s);
      const toe = 36 + 22*i - step*6 + 10*load + 13*lift;
      const knee = toe - 7 + 19*lift;
      const end = -Math.max(0,step)*10 - 12*lift * (i-1);
      const leg = `M${22 + i*10} ${body+9} Q${knee+10} ${body-12} ${knee+8} ${body+9} L${toe} ${end}`;
      p.line(leg,edge,14);
      if (!shadow) p.line(leg,'#ff8055',7);
    }
    p.end();
  }
  p.at(0, body, tilt, 1 + .13*load, 1 - .19*load);
  for (const s of [-1, 1]) {
    const raise = lift * .86 + .24 * sin(walk+s) + pulse * .4 - .38 * load;
    p.at(0, 0, 0, s, 1);
    p.line(`M52 12 Q86 32 101 ${-11-raise*36}`,edge,18);
    p.at(105, -17-raise*36, -.32-raise*.38);
    p.path('M-21 11 Q-37 -16 -12 -38 Q-3 -40 1 -15 L23 -32 Q37 -20 28 4 Q10 33 -21 11Z',shell,edge,4);
    if (!shadow) {
      p.line('M-18 -5 Q-22 -14 -14 -23','#ffd394',5);
      const snap = toy.time - toy.last.crab;
      if (!baby && snap < .32) {
        p.at(36,-31,.4,1+snap);
        p.c.globalAlpha = 1 - snap/.32;
        p.line('M-1 -6 L-7 -22 M14 -2 L31 -19 M19 12 L39 12',cream,5);
        p.end();
      }
    }
    p.end();
    p.end();
  }
  p.path('M-70 -3 C-65 -50 61 -54 70 -6 Q79 39 0 40 Q-76 41 -70 -3',shell,edge,5);
  const look = toy.phase !== 'ready';
  if (!shadow) {
    p.oval(0, 24, 38, 12, '#ff936b');
    p.line('M-56 -11 Q-48 -23 -35 -24', '#ffd693', 4);
  }
  for (const s of [-1,1]) {
    const ey = -34 - 5*pulse + load*6;
    p.oval(s*30, ey, 27, 31, edge);
    const open = c.t > .09 && c.t < .32 ? .1 : blink(toy.time + .6);
    if (shadow) {
      p.oval(30*s,ey,16,19*open,'#ffe7ac');
      p.oval(30*s+(look?5:-4),ey-4,9,11*open,shade);
    } else {
      eye(p,30*s,ey,23,look ? .8 : -.55,look ? -.89 : -.24,open);
      p.oval(46*s,4,12,7,'#ffaf89');
    }
  }
  const mouth = shadow ? '#ffde9e' : ink;
  if (look && c.t < 2.5) p.oval(0,9,9,12,mouth);
  else if (lift > .15 || toy.light > .7) {
    p.path('M-20 4 Q0 10 20 4 Q14 33 -5 26 Q-15 23 -20 4',mouth);
    if (!shadow) p.oval(0,21,9,4,'#ff907a');
  } else p.line('M-15 6 Q1 21 16 5',mouth,5);
  p.end();
  p.end();
}

export function fish(p: Paint, toy: Toy) {
  const { x,y,bulbX,bulbY,pulse } = toy.fish, t = toy.time;

  const edge = '#32507c';
  p.at(x, y);
  const fin = p.grad(-80,40,'#8bffde','#30d7c7','#167bc0');
  p.line(`M12 -49 Q21 -172 ${bulbX-x} ${bulbY-y}`,edge,10);
  p.line(`M12 -49 Q21 -172 ${bulbX-x} ${bulbY-y}`,gold,5);
  p.at(0,0,.07*sin(3*t) - .045*toy.velocity,1-.16*pulse,1+.2*pulse);
  p.at(-77, 0, .24*sin(t*6)+.38*pulse, 1+.14*cos(t*6),1);
  p.path('M6 -3 Q-25 -59 -64 -52 Q-88 -48 -60 -6 Q-100 53 -61 49 Q-11 42 6 -3',fin,edge,5);
  p.line('M-6 -2 Q-32 -5 -54 -29 M-9 3 Q-26 7 -51 26','#bcffe7',4);
  p.end();
  p.path('M-70 -28 Q-83 -85 -28 -82 Q-8 -82 8 -48 M-62 21 Q-61 97 -12 67 L9 36', fin,edge,5);
  p.path('M-89 -6 Q-72 -71 5 -70 C105 -73 120 50 24 63 Q-64 83 -89 4Z',
    p.grad(-70,66,'#fff178','#ffbe27','#ff8650','#f35464'), '#af4652',5);
  p.path('M-60 34 Q-16 55 9 24 Q41 -8 83 5 Q80 54 21 61 Q-27 71 -60 34',p.grad(6,66,'#fffbd3','#ffda75'));
  p.line('M-63 -37 Q-47 -56 -12 -59','#fff7b0',6);
  for (let i=0; i<3; i++) p.oval(-61+14*i,-12-i*9,5,6,cream);
  p.at(-16,14,.4*sin(t*5)+pulse*.65);
  p.path('M0 0 Q-14 -24 -49 -5 Q-63 11 -32 24 Q-5 33 0 0',fin,edge,4);
  p.line('M-11 1 L-35 6','#adffea',4);
  p.end();
  p.oval(15,6,13,8,'#ff7764');
  p.oval(32,-19,29,32,'#e38442');
  eye(p,32,-20,26,.68,-.44,blink(t+1.8));
  if (pulse > .28 || toy.light > .82) p.oval(72,8,10,12,ink);
  else p.line('M48 6 Q58 21 72 7',ink,5);
  p.end();
  p.end();
  p.halo(bulbX,bulbY,104+toy.light*32,'#ffe65ecf');
  p.oval(bulbX,bulbY,31,31,'#ffc543');
  p.oval(bulbX,bulbY-2,26,26,'#fff6a0');
  p.star(bulbX,bulbY-3,22,'#ffffff',t*.4);
  for (let i=0;i<7;i++) {
    const a=i*2*Math.PI/7 + .2*sin(t);
    p.at(bulbX,bulbY,a);
    p.line(`M0 -40 V${-46-5*sin(t*5+i)}`,'#fff5ab',4);
    p.end();
  }
}

// Match the island puppet's face, spiky outline, crooked aerial and proportions.
// The head, hips, arms and aerial have different centres of rotation.
export function zig(p: Paint, toy: Toy) {
  const { x,y,lean,look,spring,pop } = toy.zig;
  const t = toy.time, caught = toy.phase === 'caught', peek = toy.peek;
  const { fur,skin,dark } = ZIG;
  const edge = '#187c79';
  const kick = Math.max(0,spring)*88;
  for (const s of [-1,1]) {
    const foot = zigX + s*29;
    p.line(`M${foot} 643 L${foot+s*kick*.18} ${floor-17-kick}`, edge,34);
    p.line(`M${foot} 641 L${foot+s*kick*.18} ${floor-20-kick}`, fur,28);
  }
  p.at(zigX,650,lean*.5,1,(650-y)/155);
  p.path('M-54 -116 Q-61 23 0 18 Q60 23 56 -116',p.grad(-96,14,edge,fur),edge,4);
  p.oval(0,-33,33,37,skin);
  p.end();
  for (const s of [-1,1]) {
    const signal = s < 0 ? toy.hint : 0;
    const up = peek * 1.14 + spring + .56*look + pop + .16*sin(4*t+s);
    p.at(zigX+s*43,y+81,0,s,1);
    const reach = 38+32*up+47*signal, dy = 59-104*up-91*signal+signal*11*sin(9*t);
    const arm = `M0 0 Q32 ${52-23*up} ${reach} ${dy}`;
    p.line(arm,edge,26);
    p.line(arm,fur,20);
    p.oval(reach,dy,18,18,edge);
    p.oval(reach,dy-2,15,16,fur);
    p.end();
  }
  p.at(x,y,lean,1+.14*toy.recoil,1-.16*toy.recoil);
  const bend = .11 * sin(5*t) + .58 * spring + .37*pop;
  p.at(0,-60,bend,1,1 + .55*spring);
  p.line('M0 2 L-13 -21 L11 -34 L-4 -60',edge,10);
  p.oval(-4,-60,14,14,'#dd8143');
  p.oval(-4,-63,13,13,gold);
  p.star(-8,-68,6,cream);
  p.end();
  p.path('M-70 4 Q-74 -73 -53 -60 L-37 -91 L-19 -60 L3 -94 L20 -58 L39 -89 L54 -58 Q76 -68 70 7 Q70 86 0 86 Q-70 86 -70 4Z',
    p.grad(-83,85,'#abffd8',fur,'#39ba9d'),edge,4);
  p.oval(0,43,55,36,skin);
  const open = caught ? .08 + .99*Math.max(peek,toy.flickLift) : blink(t+2.7);
  for (const s of [-1,1]) {
    const a = -38 - 8 * peek + 6*s*look;
    p.line(`M${s*26-14} ${a} q14 -9 28 0`,dark,5);
    eye(p,s*27,-2,22, mix(-.85,-s*.7,peek), -look-.95*peek,open);
    p.oval(s*52,31,12,9,'#ff9b8b');
  }
  if (caught && peek < .25) p.line('M-12 55 Q1 61 13 55',dark,5);
  else if (caught && toy.puff > .26) {
    p.oval(-22,44,21,19,'#a0e6c0');
    p.oval(22,44,21,19,'#a0e6c0');
    p.line('M-6 46 Q0 39 6 46',dark,4);
  }
  else if (caught || look > .2) p.oval(0,48,10+peek*4,14+peek*4,dark);
  else if (toy.light > .45 || spring > .01 || pop > .1) {
    p.path('M-27 39 Q-2 43 27 39 Q22 69 -2 68 Q-23 67 -27 39',dark);
    p.oval(0,60,13,6,'#fc8a83');
  } else p.line('M-22 43 Q1 65 24 43',dark,5);
  p.end();
  if (caught && peek > 0) {
    const a = bell((toy.age - toy.delay) / .57);
    p.at(x-86,y-32,-.42,a);
    p.line('M-28 -19 L-50 -35 M-34 0 H-66 M-28 19 L-53 34','#fff4ab',7);
    p.end();
  }
}
