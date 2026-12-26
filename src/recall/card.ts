import { backdrop } from '../art/emoji';
import { SHOWN } from '../content/lines';
import { h, place } from '../core/dom';
import { type Ctx, go } from '../core/scene';
import { sfx, unlockAudio } from '../core/sfx';
import { session, timeLeft } from '../core/store';
import { caption, hideCaptions } from '../core/voice';
import { Paint } from '../show/paint';
import { bell } from '../show/toy';
import { homeButton, tickButton } from '../ui/parts';
import { drawCart, drawCushion, drawDot, drawDrum, drawLeaf, drawNib, drawStick, drawZig, GROUND, NIB_REST, ZIG_REST } from './cast';
import { cardOpened, remembered } from './memory';
import type { Lesson } from './trial';
import './lines';

const { sin, abs } = Math;
type Draw = (p: Paint, t: number) => void;
/** Three small moving pictures for each, acted by the same friends. Zig is on the left. */
const PICTURES: Record<Lesson, { say: string; draw: Draw }[]> = {
  show: [
    { say: 'ls.home', draw: (p, t) => {
      drawZig(p, { ...ZIG_REST, x: 190, lean: 0.17, tilt: 0.14, lx: -62, ly: -226, gx: 1, gy: 0.5, brow: 1, open: 0.2 + 0.2 * abs(sin(t * 5)) }, 0.1 * sin(t * 2), 0, 0);
      drawNib(p, { ...NIB_REST, x: 510, tuck: 0.35, gx: -1, gy: -0.7 }, 0, 0);
    } },
    { say: 'ls.listen', draw: (p, t) => {
      drawZig(p, { ...ZIG_REST, x: 190, lean: 0.2, tilt: 0.16, lx: -62, ly: -226, gx: 1, gy: 0.5, brow: 1, grin: 0.8 }, 0, 0, 0);
      const k = abs(sin(t * 5));
      drawNib(p, { ...NIB_REST, x: 510, tall: 0.9, lean: -0.2, gx: -1, gy: -0.4, grin: 1, open: 0.2 + 0.4 * k, lx: -98, ly: -80 - 16 * k, rx: 24, ry: -92 }, 0, 0);
    } },
    { say: 'ls.plan', draw: (p, t) => {
      drawZig(p, { ...ZIG_REST, x: 190, rx: 104, ry: -190, lx: -96, ly: -170, grin: 1, open: 0.4, gx: 1, gy: 0.4, tilt: 0.08 * sin(t * 3) }, 0.1 * sin(t * 3), 0, 0);
      drawCushion(p, 516, GROUND - 20, 0, 1, 0.75);
      drawNib(p, { ...NIB_REST, x: 510, y: 25, sit: 1, tilt: 0.15 * sin(t * 2.4), gx: -1, gy: -0.6, grin: 1, lx: -66, ly: -22, rx: 0, ry: -20 }, 0, 0);
    } },
  ],
  share: [
    { say: 'ls.rc.card.share.1', draw: (p, t) => {
      const hit = bell((t * 1.7) % 1);
      drawDrum(p, 330, (t % 0.59), 0.4);
      drawZig(p, { ...ZIG_REST, x: 160, rx: 96, ry: -200 + 44 * hit, lx: -96, ly: -180, grin: 1, open: 0.5, gx: 0.8, gy: 0.5, y: 8 * hit }, 0.15 * sin(t * 5), 0, 0);
      drawStick(p, 256, GROUND - 200 + 44 * hit, 0.7 + 1.1 * hit);
    } },
    { say: 'ls.rc.card.share.2', draw: (p, t) => {
      drawZig(p, { ...ZIG_REST, x: 190, lean: 0.08, tilt: 0.12, gx: 1, gy: 0.5, brow: 1, grin: 0.4 }, 0, 0, 0);
      drawNib(p, { ...NIB_REST, x: 510, y: 10 * abs(sin(t * 5)), tall: 0.9, lean: -0.2, gx: -1, gy: -0.3, grin: 0.7, lx: -112, ly: -84, rx: -70, ry: -20 }, 0, 0);
    } },
    { say: 'ls.rc.card.share.3', draw: (p, t) => {
      const u = abs(sin(t * 3.4));
      drawZig(p, { ...ZIG_REST, x: 150, lx: -46, ly: -90 - 40 * u, rx: 52, ry: -90 - 40 * u, grin: 1, open: 0.4, gx: 1, gy: -0.6 }, 0.1 * sin(t * 4), 0, 0);
      drawCart(p, 490, 0, 1, 9);
      p.at(0, -34); drawDrum(p, 490, 9, 0, 0, false); p.end();
      drawNib(p, { ...NIB_REST, x: 500, y: 142 + 44 * u, tall: 0.6, grin: 1, open: 0.6, lx: -98, ly: -98, rx: 34, ry: -98, gx: -0.4, gy: -0.4 }, 0, 0, 0, false);
    } },
  ],
};

/** Keep a small canvas moving for as long as the scene lasts. */
function moving(ctx: Ctx, c: HTMLCanvasElement, draw: Draw) {
  const p = new Paint(c), t0 = performance.now();
  let raf = 0, last = -99;
  const frame = (now: number) => {
    if (!ctx.alive) return;
    raf = requestAnimationFrame(frame);
    if (now - last < 32) return;
    last = now;
    p.c.clearRect(0, 0, c.width, c.height);
    p.at(0, 0);
    draw(p, (now - t0) / 1000);
    p.end();
  };
  raf = requestAnimationFrame(frame);
  ctx.onEnd(() => cancelAnimationFrame(raf));
}

/** "Try it at home", for whoever wants to see it again. Opened from the treehouse, never on the way there. */
export async function cardScene(ctx: Ctx) {
  if (!session.active) return go('start');
  const lesson = remembered()?.card;
  if (!lesson) return go('hub');
  cardOpened();
  ctx.root.append(backdrop('hub'));
  const timer = setInterval(() => { if (timeLeft() <= 0) go('ending'); }, 500);
  ctx.onEnd(() => clearInterval(timer));
  hideCaptions(false);
  const board = h('div', { class: 'abs', 'data-test': 'home-card' });
  place(board, 40, 118, 1200, 500);
  Object.assign(board.style, { background: 'var(--cream)', border: '10px solid #fff', borderRadius: '50px', boxShadow: '0 10px 0 rgba(0,0,0,.18)' });
  ctx.root.append(board);
  const steps = PICTURES[lesson].map((s, i) => {
    const c = h('canvas', { width: 700, height: 660, style: { width: '340px', height: '320px', pointerEvents: 'none' } });
    const b = h('button', { class: 'tappable', 'data-test': `home-card-${i}`, 'aria-label': `Picture ${i + 1}` }, c);
    place(b, 60 + i * 392, 150, 368, 348);
    Object.assign(b.style, { background: 'linear-gradient(#8f86e8, #d6b2ec 62%, #f6d3b0)', border: '8px solid #fff', borderRadius: '38px', overflow: 'hidden', transition: 'box-shadow .2s, scale .2s' });
    ctx.root.append(b);
    moving(ctx, c, (p, t) => { p.c.translate(350, 604); p.c.scale(1.26, 1.26); p.c.translate(-345, -GROUND); s.draw(p, t); });
    ctx.on(b, () => { unlockAudio(); sfx.pop(); void tell(i, true); });
    return b;
  });
  const words = h('p', { class: 'abs' }, SHOWN[`mission.${lesson}`] ?? '');
  Object.assign(words.style, { left: '90px', width: '1100px', top: '512px', margin: '0', textAlign: 'center', fontSize: '25px', lineHeight: '1.3' });
  const tick = tickButton(640, 700);
  ctx.root.append(words, tick);
  homeButton(ctx);
  ctx.on(tick, () => { sfx.pop(); go('hub'); });

  let turn = 0;
  async function tell(i: number, alone = false) {
    const mine = ++turn;
    try {
      for (let k = i; k < (alone ? i + 1 : steps.length); k++) {
        steps.forEach((b, n) => { b.style.boxShadow = n === k ? '0 0 0 9px #ffc94a' : 'none'; b.style.scale = n === k ? '1.03' : '1'; });
        await ctx.say(PICTURES[lesson!][k].say);
        if (mine !== turn) return;
        await ctx.wait(350);
        if (mine !== turn) return;
      }
      steps.forEach((b) => { b.style.boxShadow = 'none'; b.style.scale = '1'; });
      caption(null);
    } catch { /* the scene has ended */ }
  }
  await tell(0);
}

export interface Extra { el: HTMLElement; to: string }
const SIZE = 124;
/**
 * Two small extras in the treehouse, neither of them announced: the last home card, to look at again,
 * and (in a later session) a bit of weather. They sit between the ladder and the chimps on the
 * chooser's half (`turn`, or -1 for one player), and the treehouse decides when they can be chosen,
 * the same as everything else there.
 */
export function extras(ctx: Ctx, turn: number): Extra[] {
  const mine = remembered(), out: Extra[] = [];
  if (!mine) return out;
  const add = (id: string, label: string, slot: number, sky: string, draw: Draw, to: string) => {
    const x = turn < 0 ? 228 + 146 * slot : turn === 0 ? 324 + 146 * slot : 1280 - 324 - SIZE - 146 * slot;
    const c = h('canvas', { width: 220, height: 220, style: { width: '100%', height: '100%', borderRadius: '50%', pointerEvents: 'none' } });
    const b = h('button', { class: 'tappable pop-in', 'data-test': id, 'aria-label': label }, c);
    place(b, x, 606, SIZE, SIZE);
    Object.assign(b.style, { zIndex: '6', borderRadius: '50%', border: '6px solid #fff', background: sky, boxShadow: '0 6px 0 rgba(0,0,0,.18)' });
    ctx.root.append(b);
    moving(ctx, c, draw);
    out.push({ el: b, to });
    return b;
  };
  const card = mine.card && add('home-card-open', 'Try it at home', 0, '#b9a4ee', (p, t) => {
    p.c.scale(0.86, 0.86);
    p.c.translate(-370, -540);
    drawNib(p, { ...NIB_REST, x: 510, tall: 0.5, tilt: 0.12 * sin(t * 2), grin: 1, open: 0.3, lx: -84, ly: -78 - 10 * sin(t * 4), gx: -0.3 }, 0, bell(((t % 3.4) - 2) / 0.14), 0, false);
  }, 'recall-card');
  // A card nobody has looked at yet gives a little wave now and then. It says nothing, and nothing waits for it.
  if (card && mine.fresh) void (async () => {
    for (let i = 0; i < 3; i++) {
      await ctx.wait(i ? 7000 : 1800, true);
      card.classList.add('nudge');
      await ctx.wait(2200, true);
      card.classList.remove('nudge');
    }
  })().catch(() => {});
  if (mine.from !== undefined && mine.from !== session.startedAt) {
    add('later-open', 'A rainy day', mine.card ? 1 : 0, '#8fb4d6', (p, t) => {
      p.c.scale(0.42, 0.42);
      p.c.translate(-20, -270);
      drawLeaf(p, 330, GROUND - 130, 0.05 * sin(t * 2), (t * 1.1) % 1);
      drawDot(p, { ...ZIG_REST, x: 262, rx: 68, ry: -130, lx: -70, ly: -56, gx: 0.6, gy: -0.6 }, 0, 0, 0.1 * sin(t * 2));
      let d = '';
      for (let i = 0; i < 12; i++) d += `M${10 + i * 48} ${270 + ((t * 420 + i * 97) % 520)} l-4 34 `;
      p.line(d, '#ffffffb0', 7);
    }, 'recall-later');
  }
  return out;
}
