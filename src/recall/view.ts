import { arc, bell, clamp, mix, smooth, wave } from '../show/toy';
import { drawCushion, drawNote, drawPot, drawRack, drawStick, drawStone, drawThought, GROUND, type NibPose, type ZigPose } from './cast';
import { Look, type Rect, type SetNib, type SetZig, type Spot, Thing } from './look';
import type { Play, Wish } from './play';

const { sin, PI, abs, max, exp, floor } = Math;
const RACK = 102, HOME = 300, NEST = 930, STONE = 772;
const THOUGHTS = [785, 1098] as const;

/** The Little Show ending: a drum, a spare stick, a cushion, and somebody small who hangs back. */
export class ShowView extends Look<Play> {
  private stick = new Thing({ x: RACK, y: 630, a: 0.12 });
  private cushion = new Thing({ x: RACK, y: 418, a: 0 });
  protected scare() { return this.m.time - this.m.tuck; }
  protected busy() { return !!this.m.held; }

  /** What Nib would like, told with the whole body. `big` once somebody has asked. */
  private longing(w: Wish, big: boolean): Partial<NibPose> {
    const t = this.m.time;
    if (w === 'play') {
      // up on tiptoe, leaning at the drum, tapping the beat on the shell: tik, tik-tik
      const r = t % 1.7, knock = max(bell((r + 0.09) / 0.18), bell((r - 0.33) / 0.18), bell((r - 0.55) / 0.18));
      return {
        tall: (big ? 1 : 0.62) + 0.14 * knock, lean: big ? -0.24 : -0.17, gx: -1, gy: 0.75, grin: 0.8, open: 0.18 + 0.3 * knock,
        rx: 26, ry: -100 + (big ? 24 : 16) * knock - 10, lx: big ? -100 : -86, ly: -36 - 22 * (1 - knock), droop: -0.12,
      };
    }
    // sitting down, mitts under the chin, swaying to a tune of their own and gazing at the drummer
    const sway = sin(t * 1.9);
    return {
      sit: 1, tall: -0.05, lean: 0.02 + 0.05 * sway, tilt: (big ? 0.19 : 0.13) * sway, gx: -0.85, gy: -0.6, grin: 0.95, lid: 0.18,
      lx: -66, ly: -24 + 2 * sway, rx: 0, ry: -22 - 2 * sway,
    };
  }

  protected pose(Z: SetZig, N: SetNib, _z: ZigPose, n: NibPose) {
    const m = this.m, t = m.time, a = m.age, breath = sin(t * 3.1);
    const here = m.variant === 'B' ? clamp(this.zig.v.x, HOME, 560) : HOME;
    let drum = 500;
    switch (m.phase) {
      case 'pause': {
        // Wound right up, stick aloft, and then... looking about. A glance at the stick, at Nib, at you.
        const g = (a + 0.2) % 4.6, up = g < 1.1, you = g > 2.9 && g < 4;
        const wind = smooth(a / 0.32);
        Z({
          lean: mix(0.14, -0.13, wind), squash: 0.12 + 0.03 * breath, rx: 92, ry: -330 + 4 * sin(t * 31), lx: -92, ly: -196 + 8 * breath,
          gx: up ? 0.6 : you ? 0 : 1, gy: up ? -1 : you ? 0.12 : 0.5, tilt: you ? -0.13 : up ? -0.05 : 0.06, brow: you ? 1 : 0.6,
          grin: 0.9, open: a < 1.5 ? 0.55 : up ? 0.3 : 0,
        });
        N({ ...this.longing(m.wish, false), tuck: a < 0.6 ? 0.95 : up && a < 1.4 ? 0.42 : 0 });
        break;
      }
      case 'plan': {
        // The tiptoe of somebody with a marvellous idea. Eyes shut, nose up: not looking at Nib at all.
        const strides = 5, u = clamp((a - 0.7) / 2.8) * strides;
        const x = mix(HOME, 560, (floor(u) + smooth((u % 1) / 0.72)) / strides);
        const there = a > 3.6, peek = there && a % 1.5 > 0.85;
        Z({
          x: a < 0.7 ? HOME : x, lean: there ? 0.17 : -0.11 + 0.05 * sin(u * PI), tilt: there ? 0.02 : -0.17, hy: there ? 4 : -9, lid: 1, wink: peek ? 0 : 1, gx: 0.2, gy: 0.2,
          rx: there ? 142 : 70, ry: there ? -190 + 5 * sin(t * 6) : -318, lx: -88, ly: -122 + 18 * sin(u * PI * 2), grin: 1, brow: 0.9, y: there ? 0 : 7 * arc(u % 1),
        });
        if (a < 0.7) Z({ lid: 0, wink: 0, gx: -0.9, gy: -0.5, lx: -140, ly: -210, lean: -0.15, open: 0.6, grin: 1, y: 26 * arc(a / 0.45) });
        N({ ...this.longing(m.wish, there), tuck: a < 0.5 ? 0.9 : 0 });
        // Nib glances up at whatever is on its way over, then back to what they really want
        if (a % 2.6 > 1.9) N({ gx: -0.7, gy: -0.9, grin: m.plan === m.wish ? 1 : -0.2 });
        break;
      }
      case 'ask': {
        const w = wave(t - m.stopped, 16), stop = a < 0.75;
        Z({
          x: here, palm: stop ? 1 : 0, lx: stop ? -84 : -62, ly: stop ? -262 : -226, lean: stop ? 0.13 * w - 0.05 : 0.19, tilt: stop ? 0.2 * w : 0.15,
          gx: 1, gy: 0.5, brow: 1, grin: 0.35, open: a < 0.35 ? 0.4 : 0, rx: m.held ? 146 : 78, ry: m.held ? -138 : -100, hx: stop ? 0 : 12,
        });
        N({ x: 892, tall: 0.75 + 0.1 * sin(t * 6), lean: -0.12, gx: -1, gy: -0.8, grin: 0.8, open: a % 0.9 < 0.3 ? 0.3 : 0, lx: -94, ly: -82 + 14 * sin(t * 11), rx: 20, ry: -34 });
        break;
      }
      case 'answer': {
        const g = a % 3, you = g > 1.9, prop = g > 1.1 && !you;
        const suits = m.held === m.wish, odd = !!m.held && !suits;
        // empty hands say "how?"; a hand with the wrong thing in it gets a long, puzzled look
        Z({
          x: here, lean: you ? 0 : 0.15, tilt: you ? 0.16 : odd && prop ? -0.16 : 0.12, brow: odd ? 0.25 : 1, grin: odd ? 0.1 : 0.7, open: a < 0.4 ? 0.35 : 0,
          gx: you ? 0 : prop ? (odd ? 0.8 : -1) : 1, gy: you ? 0.15 : prop && odd ? 0.9 : 0.35,
          lx: you ? -104 : odd ? -76 : -62, ly: you ? -140 : odd ? -250 : -226, rx: m.held ? 146 : 98, ry: m.held ? -138 : you ? -132 : -100,
        });
        if (suits) Z({ grin: 1, brow: 1, open: 0.4, tilt: 0.1, y: 14 * abs(sin(a * 6)) });
        N({ x: 892, ...this.longing(m.wish, true) });
        break;
      }
      case 'offer': {
        const reach = smooth((a - 0.18) / 0.3);
        Z({
          x: m.variant === 'B' ? here : 352, lean: mix(-0.2, 0.27, reach), lx: mix(-150, -70, reach), ly: mix(-230, -96, reach), rx: 152, ry: mix(-120, -176, reach) + 5 * sin(t * 7),
          gx: 1, gy: 0.4, brow: 1, grin: 0.9, open: 0.15, hx: 12 * reach, tilt: 0.1,
        });
        N({ x: 880, tall: 0.5, lean: -0.1, gx: -1, gy: -0.65, grin: 0.5, open: 0.2, lx: -86, ly: -48, rx: 0, ry: -44 });
        break;
      }
      case 'miss': {
        const no = a < 1 ? 0.26 * sin(a * 17) * (1 - a) : 0;
        Z({ x: m.variant === 'B' ? here : 352, lean: 0.06, hy: 9, tilt: 0.16, brow: -0.7, grin: -0.25, gx: 1, gy: 0.5, rx: a < 0.9 ? 150 : 74, ry: a < 0.9 ? -170 : -92, squash: 0.16, open: a > 1.1 && a < 1.6 ? 0.25 : 0 });
        if (a < 1) N({ x: 896, tilt: no, lean: 0.12, gx: -0.7, gy: -0.3, grin: -0.1, lx: -104, ly: -62, rx: -78, ry: -40 });
        else N({ x: 896, ...this.longing(m.wish, true) });
        break;
      }
      case 'muddle': {
        // It went nicely for Zig. It is not much fun for Nib, and there is nothing to see here.
        const puzzled = a > 1.5;
        Z({
          x: HOME, gx: puzzled && a % 3.6 > 2.3 ? 0 : 1, gy: puzzled ? 0.45 : 0.6, tilt: puzzled ? 0.24 : 0, brow: puzzled ? -0.35 : 0.3, grin: puzzled ? 0 : 0.7,
          lx: puzzled ? -76 + 7 * sin(t * 13) : -80, ly: puzzled ? -264 : -110, rx: 100, ry: puzzled ? -96 : -180, hx: puzzled ? 7 : 0,
        });
        if (m.has === 'watch') {
          const tap = bell((t % 2.1) / 0.24);
          N({ y: 25, sit: 1, droop: 0.75, tall: -0.2, gx: -1, gy: 0.9, lid: 0.3, grin: -0.75, rx: 24, ry: -86 + 14 * tap, lx: -66, ly: -12, tilt: -0.05 });
        } else N({ droop: 0.6, lean: 0.2 * sin(t * 2.6), tall: -0.1, gx: -0.4, gy: -1, grin: -0.6, open: 0.12, lx: -78, ly: -92, rx: -46, ry: -88 });
        break;
      }
      case 'join':
      case 'jam': {
        const join = m.phase === 'join', bop = join ? 0 : abs(sin(t * 5));
        const host = arc((t - m.hop[0]) / 0.36), guest = arc((t - m.hop[1]) / 0.36);
        if (m.wish === 'play') {
          drum = 592;
          Z({ x: 440, lean: 0.08, rx: 92, ry: -210, lx: -92, ly: -160 - 40 * bop, y: 18 * host });
          N({
            x: STONE + 14, y: 36 + 30 * guest + (join ? 70 * arc((a - 0.4) / 0.6) : 0), tall: 0.5 + 0.3 * bop, gx: -1, gy: 0.6, lean: -0.14 + 0.1 * bop,
            lx: -92, ly: -78 + 34 * exp(-max(0, t - m.tik) * 9), rx: 22, ry: -66 - 20 * bop, grin: 1, open: 0.35 + 0.35 * guest,
          });
          if (join && a < 0.45) N({ tall: 1.1, open: 0.9, lx: -100, ly: -108, rx: -54, ry: -118, gy: -1 });
        } else {
          const sat = !join || a >= 0.4;
          Z({ x: 330, lean: 0.04 + 0.07 * sin(t * 2.5), rx: 92, ry: -190, lx: -96, ly: -150 - 46 * bop, gx: t % 2.4 > 1.3 ? 1 : 0.7, y: 18 * host });
          N({
            x: 900, y: (sat ? 25 : 0) + (join ? 130 * arc((a - 0.12) / 0.52) : 0) + 16 * guest, sit: sat ? 1 : 0, tall: 0.1 + 0.3 * guest, tilt: 0.16 * sin(t * 2.5), gx: -0.9, gy: -0.7,
            lx: guest > 0.05 ? -52 : -66, ly: guest > 0.05 ? -92 : -22, rx: guest > 0.05 ? -34 : 0, ry: guest > 0.05 ? -92 : -20, grin: 1, open: 0.2 + 0.6 * guest, lid: guest > 0.2 ? 1 : 0.1,
          });
        }
        Z({ grin: 1, brow: 0.8, open: 0.25 + 0.4 * host, squash: 0.1 * bop, gy: 0.3, tilt: 0.08 * sin(t * 2.5) });
        break;
      }
      case 'thanks':
        drum = 640;
        this.highFive(Z, N);
    }
    // a watcher feels every soft note
    if (m.wish === 'watch' && t - m.hit < 0.5 && m.phase !== 'jam') N({ tilt: n.tilt + 0.24 * wave(t - m.hit, 13), grin: 1 });
    return drum;
  }

  protected hands(): Spot {
    const m = this.m, v = this.zig.v, party = m.phase === 'jam' || m.phase === 'join';
    if (m.held || m.phase === 'thanks') return { x: v.x + v.lx, y: GROUND + v.ly - v.y, a: m.held ? -0.7 : -0.5 };
    return { x: v.x + v.rx, y: GROUND + v.ry - v.y, a: m.phase === 'pause' ? -0.34 : party ? 0.5 : 1.9 };
  }

  protected things() {
    const m = this.m, v = this.zig.v, w = this.nib.v, now = m.time;
    const hand: Spot = { x: v.x + v.rx, y: GROUND + v.ry - v.y, a: 0 };
    const shown = (k: Wish) => (m.talking === `lab.${k}` ? wave(0.02 + ((now * 1.6) % 1) * 0.5, 16) * 1.2 : 0) + wave(m.since(k === 'play' ? 'stick' : 'cushion'), 20) * 0.35;
    if (m.held === 'play') this.stick.follow('zig', { ...hand, a: m.phase === 'plan' ? 0.2 : 0.7 }, now);
    else if (m.has === 'play') {
      const strike = exp(-max(0, now - m.tik) * 9);
      this.stick.follow('nib', { x: w.x + w.lx, y: GROUND - w.y + w.ly - 34 * w.tall, a: m.phase === 'muddle' ? 0.5 + 0.5 * sin(now * 2.6) : -0.75 - 0.95 * strike }, now, 170);
    } else this.stick.follow('rack', { x: RACK + 6, y: 628, a: 0.12 + shown('play') }, now);
    if (m.held === 'watch') this.cushion.follow('zig', m.phase === 'plan' && m.age < 3.6 ? { x: hand.x, y: hand.y - 42, a: 0.1 * sin(now * 7) } : { x: hand.x + 34, y: hand.y - 6, a: 0.12 }, now);
    else if (m.has === 'watch') this.cushion.follow('nib', { x: 906, y: GROUND - 20, a: 0 }, now, 190);
    else this.cushion.follow('rack', { x: RACK, y: 416, a: shown('watch') * 0.6 }, now);
  }

  private thing(kind: Wish) {
    const s = (kind === 'play' ? this.stick : this.cushion).at;
    if (kind === 'play') drawStick(this.p, s.x, s.y, s.a, this.m.phase === 'muddle' && this.m.has === 'play' ? 1.35 : 0.9, 'blue');
    else drawCushion(this.p, s.x, s.y, s.a, 1, this.sat ? 0.75 : 0);
  }
  private get sat() { return this.m.has === 'watch' && !this.cushion.flying(this.m.time); }
  protected back() {
    const { p, m } = this, t = m.time;
    const inRack = (k: Wish) => m.held !== k && m.has !== k;
    drawRack(p, RACK);
    drawStone(p, STONE);
    if (inRack('play') && !this.stick.flying(t)) this.thing('play');
    if (inRack('watch') && !this.cushion.flying(t)) this.thing('watch');
    drawPot(p, RACK);
    if (this.sat) this.thing('watch');
  }
  protected front() {
    const { p, m } = this, t = m.time, z = this.zig.v;
    if (m.held === 'play' || m.has === 'play' || this.stick.flying(t)) this.thing('play');
    if (m.held === 'watch' || (this.cushion.flying(t) && !this.sat)) this.thing('watch');
    if (m.held && !this.stick.flying(t) && !this.cushion.flying(t)) {
      // fingers round whatever is being held out
      p.oval(z.x + z.rx, GROUND + z.ry - z.y, 15, 13, '#187c79');
      p.oval(z.x + z.rx, GROUND + z.ry - z.y - 1, 12, 10, '#4fd1a5');
    }
  }
  /** Knocks on the shell, or a hum. And in duo, the two thoughts. */
  protected over() {
    const { p, m } = this, t = m.time, n = this.nib.v;
    if (['pause', 'plan', 'answer'].includes(m.phase) && n.tuck < 0.3) {
      if (m.wish === 'play') {
        const r = t % 1.7;
        for (const at of [0, 0.42, 0.64]) {
          const u = (r - at) / 0.3;
          if (u > 0 && u < 1) for (const a of [-0.7, 0, 0.7]) {
            p.at(n.x + 46, GROUND - 148 - 34 * n.tall, a);
            p.c.globalAlpha = 1 - u;
            p.line(`M0 ${-14 - 12 * u} V${-30 - 14 * u}`, '#fff6c2', 7);
            p.c.globalAlpha = 1;
            p.end();
          }
        }
      } else {
        const u = (t * 0.4) % 1;
        p.c.globalAlpha = bell(u);
        drawNote(p, n.x + 62 + 24 * sin(u * 6), GROUND - 168 - 74 * u, 23, floor(t * 0.4));
        p.c.globalAlpha = 1;
      }
    }
    if (m.open) m.order.forEach((k, i) => drawThought(p, k, THOUGHTS[i], 330, t, t - m.openAt - i * 0.12, m.talking === `opt.${k}`, n.x - 20, GROUND - 190));
  }

  protected places() {
    const m = this.m, out: Record<string, Rect> = {};
    out.drum = [this.drumX - 80, 560, 160, 170];
    out.zig = [this.zig.v.x - 95, 290, 190, 430];
    if (m.held !== 'watch' && m.has !== 'watch') out.cushion = [15, 310, 175, 165];
    if (m.held !== 'play' && m.has !== 'play') out.stick = [15, 505, 175, 215];
    out.nib = [this.nib.v.x - 115, 455, 230, 275];
    if (m.open) m.order.forEach((k, i) => (out[k] = [THOUGHTS[i] - 110, 220, 220, 214]));
    return out;
  }
}
void NEST;
