import { Paint } from '../show/paint';
import { arc, bell, clamp, mix, smooth, wave } from '../show/toy';
import {
  drawCushion, drawDrum, drawNib, drawNote, drawStick, drawZig,
  DRUM_TOP, GROUND, NIB_REST, type NibKey, type NibPose, Rig, ZIG_REST, type ZigKey, type ZigPose,
} from './cast';
import type { Moment } from './core';

const { sin, cos, PI, abs, max, exp, floor } = Math;
export type Rect = [x: number, y: number, w: number, h: number];
export type Spot = { x: number; y: number; a: number };
export type SetZig = (v: Partial<ZigPose>) => void;
export type SetNib = (v: Partial<NibPose>) => void;

export const LAMPS = 11;
const lamp = (i: number) => {
  const u = (i + 0.5) / LAMPS;
  return { x: 40 + 1200 * u, y: 150 + 150 * u * (1 - u) + 7 * sin(i * 2.1) };
};

/** A thing that can be handed about: whenever its keeper changes, it hops across in an arc. */
export class Thing {
  at: Spot;
  private from: Spot;
  private keeper = '';
  private left = -9;
  constructor(at: Spot) { this.at = { ...at }; this.from = { ...at }; }
  follow(keeper: string, to: Spot, now: number, high = 130) {
    if (keeper !== this.keeper) {
      if (this.keeper) this.left = now;
      this.keeper = keeper;
      this.from = { ...this.at };
    }
    const u = (now - this.left) / 0.56, k = smooth(u);
    this.at = u >= 1 ? { ...to } : {
      x: mix(this.from.x, to.x, k), y: mix(this.from.y, to.y, k) - high * arc(u), a: mix(this.from.a, to.a, k) + (u > 0 ? 0.9 * sin(u * PI * 2) : 0),
    };
  }
  flying(now: number) { return now - this.left < 0.56; }
}

/**
 * What the trial endings share on screen: Zig, Nib, the drum, the lamps, the last beats and the jump
 * home. Everything is laid out with the host on the left; on the next visit the picture is mirrored.
 */
export abstract class Look<M extends Moment = Moment> {
  zig = new Rig<ZigKey>(ZIG_REST, { x: 70, lx: 210, ly: 210, rx: 260, ry: 260, gx: 320, gy: 320, lid: 420, wink: 420, open: 420, y: 330 });
  nib = new Rig<NibKey>({ ...NIB_REST, tuck: 1 }, { x: 62, lx: 330, ly: 330, rx: 330, ry: 330, gx: 320, gy: 320, lid: 420, open: 420, tuck: 210, y: 210 });
  speaker: 'zig' | 'nib' | 'dot' | '' = '';
  protected drumX = 500;
  /** how far off the ground the drum is */
  protected drumY = 0;
  protected mallet: Spot = { x: 300, y: 600, a: 2 };
  protected aerial = 0;
  private aerialV = 0;
  protected walkZ = 0;
  protected walkN = 0;

  constructor(protected m: M, protected p: Paint, private wide: CanvasImageSource, private house: HTMLImageElement) {}

  /* ---------- each ending fills these in ---------- */
  /** Set the poses for this instant; returns where the drum would like to be. */
  protected abstract pose(Z: SetZig, N: SetNib, z: ZigPose, n: NibPose): number;
  protected abstract things(dt: number): void;
  protected abstract hands(strike: number): Spot;
  protected abstract places(): Record<string, Rect>;
  protected back() {}
  protected front() {}
  protected over() {}
  protected scare() { return 99; }

  rects(): Record<string, Rect> {
    return this.m.finale ? { left: [0, 120, 640, 640], right: [640, 120, 640, 640] } : this.places();
  }
  /** How far everybody is into the last jumps, for the friends who are drawn on top. */
  lift(side: 0 | 1, late = 0) {
    const m = this.m;
    if (m.phase === 'beats' || m.phase === 'echo') return 58 * arc((m.time - m.hop[side] - late) / 0.42);
    if (m.phase === 'land') return 270 * arc((m.age - 0.12) / 0.86);
    return 0;
  }
  /** Where a landing squashes, 0 to 1. */
  get thud() { return this.m.phase === 'land' ? max(0, wave(this.m.age - 0.98, 15)) : 0; }

  private wayHome(Z: SetZig, N: SetNib) {
    const m = this.m, t = m.time, a = m.age, breath = sin(t * 3.1);
    const calling = m.phase === 'beats' && !m.rhythm.length;
    const flung = m.phase === 'land' && a > 0.12 && a < 0.98, resting = m.phase === 'rest' || (m.phase === 'land' && a > 1.05);
    Z({
      x: 470, y: this.lift(0), rx: 96, ry: calling ? -236 + 26 * sin(t * 6) : -206, lx: -98, ly: -190, gx: calling ? 0 : 0.4, gy: 0.1, brow: 1, grin: 1, open: 0.45, squash: 0.08 * abs(sin(t * 5)),
      tilt: calling ? -0.12 : 0.05 * sin(t * 5),
    });
    N({ x: 816, y: this.lift(1), tall: 0.7, gx: calling ? -0.2 : -0.8, gy: -0.2, grin: 1, open: 0.45, lx: -84, ly: -90, rx: 26, ry: -92 });
    if (flung) {
      Z({ lx: -120, ly: -270, rx: 120, ry: -270, open: 0.9, gy: 0.9, tilt: 0.1 });
      N({ lx: -92, ly: -128, rx: 34, ry: -128, open: 0.9, tuck: 0.1, lean: 0.2 });
    }
    if (resting) {
      Z({ y: 12, squash: 0.5 + 0.05 * breath, lid: 1, open: 0.12 + 0.08 * breath, grin: 0.7, lx: -46, ly: -92, rx: 46, ry: -92, tilt: 0.13, hy: 8 });
      N({ y: 22, sit: 1, tall: -0.1, lid: 1, open: 0.05, grin: 0.8, lx: -62, ly: -20, rx: 4, ry: -20, tilt: -0.12 + 0.03 * breath, droop: 0.35 });
    }
    return 640;
  }
  /** Two very different hands meet in the middle. */
  protected highFive(Z: SetZig, N: SetNib) {
    const a = this.m.age, reach = smooth((a - 0.25) / 0.35), slap = wave(a - 0.75, 19), shut = a > 0.8 && a < 1.7 ? 1 : 0;
    Z({ x: 566, lean: 0.12 - 0.12 * slap, rx: mix(84, 108, reach), ry: mix(-110, -164, reach), gx: 1, gy: 0.5, brow: 0.9, grin: 1, open: a < 1.6 ? 0.45 : 0.1, lid: shut, lx: -96, ly: -190, squash: -0.1 + 0.2 * slap });
    N({ x: 748, tall: 1.25, lean: -0.12 + 0.12 * slap, lx: mix(-70, -78, reach), ly: mix(-60, -92, reach), rx: 24, ry: -92, gx: -1, gy: -0.8, grin: 1, open: 0.5, lid: shut });
  }

  step(dt: number) {
    const m = this.m, t = m.time, breath = sin(t * 3.1);
    const z: ZigPose = { ...ZIG_REST, squash: 0.035 * breath, hy: 2 * sin(3.1 * t + 0.7) };
    const n: NibPose = { ...NIB_REST, tall: 0.05 * sin(t * 2.7), gy: 0.05 };
    const Z: SetZig = (v) => Object.assign(z, v), N: SetNib = (v) => Object.assign(n, v);
    const drum = m.finale ? this.wayHome(Z, N) : this.pose(Z, N, z, n);

    const scare = this.scare();
    if (scare < 1.5) {
      // a bang sends Nib indoors, whatever else was going on
      N({ ...NIB_REST, x: n.x + 26 * smooth(scare / 0.12), tuck: 1, y: 22 * arc(scare / 0.24) });
      if (scare > 0.25) Z({ brow: 0.8, open: 0.4, grin: 0, gx: 1, gy: 0.5 });
    }
    if (m.since('zig') < 0.5) z.squash += 0.4 * wave(m.since('zig'), 21);
    if (m.since('nib') < 0.5) n.tall += 0.6 * wave(m.since('nib'), 21);
    const mouthing = 0.16 + 0.34 * abs(sin(t * 14));
    if (this.speaker === 'zig') z.open = max(mouthing, z.open * 0.5);
    if (this.speaker === 'nib' && scare > 1.5) n.open = max(mouthing, n.open * 0.5);

    const zx = this.zig.v.x, nx = this.nib.v.x, v = this.zig.v;
    this.zig.step(z, dt);
    this.nib.step(n, dt);
    this.drumX += (drum - this.drumX) * (1 - exp(-dt * 9));
    this.walkZ = stride(this.walkZ, v.x - zx, dt, 46);
    this.walkN = stride(this.walkN, this.nib.v.x - nx, dt, 27);
    // the aerial hangs back when the head moves, and is still going after it stops
    const pull = -0.0011 * this.zig.d.x - 0.108 * this.zig.d.lean + 0.0008 * this.zig.d.y * (m.phase === 'land' ? 2.2 : 1);
    this.aerialV += ((pull - this.aerial) * 90 - this.aerialV * 4.6) * dt;
    if (m.time - m.hit < dt * 1.5) this.aerialV += 2.4 * m.force;
    this.aerial = clamp(this.aerial + this.aerialV * dt, -1, 1);

    this.things(dt);
    this.drumming(dt);
  }
  /** Zig's stick goes where his hand goes, and is on the drum the moment it is hit. */
  private drumming(dt: number) {
    const m = this.m, v = this.zig.v;
    const strike = m.phase === 'ask' ? 0 : exp(-max(0, m.time - m.hit) * 8.5);
    const to = m.finale ? { x: v.x + v.rx, y: GROUND + v.ry - v.y, a: 0.5 } : this.hands(strike), quick = 1 - exp(-dt * 26);
    this.mallet.x += (to.x - this.mallet.x) * quick;
    this.mallet.y += (to.y - this.mallet.y) * quick;
    this.mallet.a += (to.a - this.mallet.a) * quick;
    if (strike <= 0.03 || !this.strikes()) return;
    const on = { x: this.drumX - 74, y: GROUND - this.drumY - DRUM_TOP - 40, a: 2 };
    this.mallet.x = mix(this.mallet.x, on.x, strike);
    this.mallet.y = mix(this.mallet.y, on.y, strike);
    this.mallet.a = mix(this.mallet.a, on.a, strike);
    if (!this.busy()) {
      v.rx = mix(v.rx, on.x - v.x, strike);
      v.ry = mix(v.ry, on.y - GROUND + v.y, strike);
    }
  }
  /** Is it Zig who is hitting the drum? And is his other hand full? */
  protected strikes() { return true; }
  protected busy() { return false; }

  draw(mirrored: boolean) {
    const { p, m } = this, c = p.c, t = m.time, z = this.zig.v, n = this.nib.v;
    c.drawImage(this.wide, 0, 0);
    c.save();
    if (mirrored) { c.translate(1280, 0); c.scale(-1, 1); }
    const home = m.phase === 'land' ? smooth((m.age - 0.34) / 0.4) : m.phase === 'rest' ? 1 : 0;
    if (home < 1) {
      this.lamps();
      if (!m.finale) this.back();
    }
    if (home > 0) {
      // at the top of the jump the night opens like an eye, and the treehouse is underneath
      c.save();
      c.beginPath();
      c.arc(640, 420, 1 + 800 * home, 0, 2 * PI);
      c.clip();
      const k = max(1280 / this.house.width, 800 / this.house.height), w = this.house.width * k, h = this.house.height * k;
      if (mirrored) { c.translate(1280, 0); c.scale(-1, 1); }
      c.drawImage(this.house, (1280 - w) / 2, 800 - h, w, h);
      c.restore();
      if (home < 1) ring(p, 640, 420, 800 * home, 16 * (1 - home) + 3, '#fff3b0');
    }
    const seated = m.phase === 'land' || m.phase === 'rest';
    if (seated) {
      const s = smooth((m.phase === 'rest' ? 9 : m.age - 0.55) / 0.25), press = m.phase === 'rest' ? 0.55 : m.age > 0.98 ? 0.55 + 0.5 * this.thud : 0;
      if (s > 0) for (const x of [z.x, n.x + 8]) drawCushion(p, x, GROUND + 6, 0, 1.15 * s, press);
    }
    const blinkZ = bell(((t % 4.3) - 3.3) / 0.15), blinkN = bell(((t % 3.7) - 2.1) / 0.14);
    if (!(seated && home > 0.5)) this.drum(m.phase === 'beats' && !m.rhythm.length ? 0.6 + 0.35 * sin(t * 6) : 0);
    if (home < 0.5 && m.phase !== 'rest') drawStick(p, this.mallet.x, this.mallet.y, this.mallet.a);
    drawZig(p, z, this.aerial, this.walkZ, blinkZ);
    drawNib(p, n, this.walkN, blinkN, 0.25 * wave(m.since('nib'), 18) + 0.012 * sin(t * 2.2));
    if (!m.finale) {
      this.front();
      this.marks();
      this.over();
    }
    c.restore();
  }
  protected drum(glow: number) {
    drawDrum(this.p, this.drumX, this.m.time - this.m.hit, this.m.force, glow);
  }

  /** Little marks in the air: a stop, notes crossing over, a high five. */
  private marks() {
    const { p, m } = this, t = m.time, z = this.zig.v, n = this.nib.v;
    const stop = t - m.stopped;
    if (stop > 0 && stop < 0.42) for (let i = 0; i < 7; i++) {
      const a = (i / 7) * 2 * PI;
      p.star(z.x + z.lx + cos(a) * (40 + 90 * stop), GROUND + z.ly + sin(a) * (40 + 90 * stop), 11 * (1 - stop / 0.42), '#fff6c2', a);
    }
    for (const note of m.notes) {
      const u = (t - note.at) / 0.72;
      if (u < 0 || u > 1.25) continue;
      const from = note.from ? n.x - 40 : z.x + 90, to = note.from ? z.x + 20 : n.x - 20;
      if (u < 1) drawNote(p, mix(from, to, smooth(u)), GROUND - 170 - 130 * arc(u) - 60 * u, 21 + 7 * bell(u), note.n);
      else for (let i = 0; i < 6; i++) {
        const a = (i / 6) * 2 * PI, k = (u - 1) / 0.25;
        p.star(to + cos(a) * (16 + 44 * k), GROUND - 230 + sin(a) * (16 + 44 * k), 9 * (1 - k), '#fff', a);
      }
    }
    if (m.phase === 'thanks' && m.age > 0.7 && m.age < 1.35) {
      const k = (m.age - 0.7) / 0.65;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * 2 * PI;
        p.star(672 + cos(a) * 125 * smooth(k), GROUND - 172 + sin(a) * 105 * smooth(k) + 40 * k * k, 15 * (1 - k), i % 2 ? '#fff' : '#ffd45a', a + k * 3);
      }
    }
  }

  /** Every note either child plays lights another lamp, so the evening they made is still there at the end. */
  private lamps() {
    const { p, m } = this, t = m.time;
    let d = 'M-20 128';
    for (let i = 0; i < LAMPS; i++) { const l = lamp(i); d += ` L${l.x} ${l.y - 20}`; }
    p.line(`${d} L1300 126`, '#2b1d4b', 5);
    for (let i = 0; i < LAMPS; i++) {
      const l = lamp(i), on = i < m.lit, col = ['#ffd45a', '#ff9bb0', '#8af0dc'][i % 3];
      p.at(l.x, l.y - 18, 0.1 * sin(t * 1.7 + i) + (i === m.lit - 1 ? 0.5 * wave(t - max(m.hit, m.tik), 15) : 0));
      p.line('M0 0 V10', '#2b1d4b', 5);
      if (on) p.halo(0, 28, 62, `${col}b8`);
      p.path('M-14 12 Q-21 30 -11 44 Q0 50 11 44 Q21 30 14 12Z', on ? col : '#5a4787', '#2b1d4b', 4);
      if (on) p.oval(-4, 25, 4, 8, '#ffffffc4');
      p.end();
    }
  }
}
export const ring = (p: Paint, x: number, y: number, r: number, w: number, col: string) => {
  p.c.strokeStyle = col;
  p.c.lineWidth = w;
  p.c.beginPath();
  p.c.arc(x, y, r, 0, 2 * PI);
  p.c.stroke();
};
/** Feet only move when the body does. Standing still, both are flat on the ground. */
export function stride(w: number, dx: number, dt: number, step: number) {
  if (abs(dx) > 24 * dt) return w + abs(dx) / step;
  return w + (Math.round(w) - w) * (1 - exp(-dt * 14));
}
export { floor as whole };

export function paper(image: HTMLImageElement, tint: string[], pool: string, stars: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 800;
  const p = new Paint(canvas), c = p.c;
  const k = max(1280 / image.width, 800 / image.height), w = image.width * k, h = image.height * k;
  c.drawImage(image, (1280 - w) / 2, 800 - h, w, h);
  c.fillStyle = p.grad(0, 800, ...tint);
  c.fillRect(0, 0, 1280, 800);
  let seed = 37;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < stars; i++) {
    const x = rand() * 1280, y = rand() * 330;
    if (i % 7) p.oval(x, y, 1.6, 1.6, '#fffbda9c');
    else p.star(x, y, 3 + rand() * 5, '#fff7e3');
  }
  // one warm pool of light, wide enough for two
  p.halo(620, 700, 640, pool, 150);
  return canvas;
}
