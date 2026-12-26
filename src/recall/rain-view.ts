import type { Paint } from '../show/paint';
import { arc, bell, clamp, mix, smooth, wave } from '../show/toy';
import { drawDot, drawLeaf, drawNib, GROUND, NIB_REST, type NibKey, type NibPose, Rig, ZIG_REST, type ZigKey, type ZigPose } from './cast';
import type { Stage } from './host';
import { type Rect, stride } from './look';
import type { Rain } from './rain';

const { sin, cos, PI, abs, max, exp } = Math;
const POOL = 500, PUDDLE = 1075;

/** Rain on the lane: one leaf, two puddles, two friends who may not feel the same about it. */
export class RainView implements Stage {
  speaker = '';
  private dot = new Rig<ZigKey>({ ...ZIG_REST, x: 270 }, { x: 60, y: 330, lx: 230, ly: 230, rx: 230, ry: 230, gx: 320, gy: 320, lid: 420, open: 420 });
  private nib = new Rig<NibKey>({ ...NIB_REST, x: 900 }, { x: 62, y: 250, lx: 330, ly: 330, rx: 330, ry: 330, gx: 320, gy: 320, lid: 420, open: 420, tuck: 210 });
  private leaf = { x: 340, y: 560, a: 0 };
  private ear = 0;
  private earV = 0;
  private walkD = 0;
  private walkN = 0;
  constructor(private m: Rain, private p: Paint, private wet: CanvasImageSource, private dry: CanvasImageSource) {}

  private get sunny() { return this.m.phase === 'sun' ? smooth(this.m.age / 1.1) : 0; }

  /** Nib's feelings about weather. */
  private feels(): Partial<NibPose> {
    const m = this.m, t = m.time;
    if (m.mind === 'cold') {
      // hugging, shivering, and not taking both eyes off that leaf
      const shake = 3.2 * sin(t * 47);
      return {
        x: 880 + shake, tall: -0.1, lean: -0.08, tilt: 0.02 * sin(t * 47), gx: -1, gy: t % 3 > 2.2 ? -1 : -0.35, droop: 0.55, grin: -0.5, open: 0.1 + 0.08 * sin(t * 30),
        lx: -34, ly: -34, rx: -40, ry: -46, lid: 0.15, y: 0,
      };
    }
    // stamping about with the tongue out to catch it
    const stamp = abs(sin(t * 5.2));
    return { x: PUDDLE - 20, y: 34 * stamp, tall: 0.8, tilt: 0.2 * sin(t * 5.2), gx: 0.2 * sin(t * 2.6), gy: -0.9, grin: 1, open: 0.75, lx: -96, ly: -96 - 16 * stamp, rx: 34, ry: -96 - 16 * (1 - stamp), droop: -0.15 };
  }

  step(dt: number) {
    const m = this.m, t = m.time, a = m.age, breath = sin(t * 3);
    const d: ZigPose = { ...ZIG_REST, x: 270, squash: 0.03 * breath, hy: 2 * sin(t * 3 + 1), rx: 66, ry: -112, lx: -72, ly: -56, grin: 0.8, gx: 0.6, gy: -0.3 };
    const n: NibPose = { ...NIB_REST, x: 900, ...this.feels() };
    const D = (v: Partial<ZigPose>) => Object.assign(d, v), N = (v: Partial<NibPose>) => Object.assign(n, v);
    const host = arc((t - m.hop[0]) / 0.42), guest = arc((t - m.hop[1]) / 0.42);
    // where the leaf would like to be, and who has it
    let leaf = { x: 0, y: 0, a: 0, loose: false };

    switch (m.phase) {
      case 'pause': {
        const g = a % 4.4, you = g > 3 && g < 4.1;
        D(g < 1.4 ? { gx: 0.3, gy: -1, grin: 1, lid: 0 } : you ? { gx: 0, gy: 0.1, tilt: 0.14, brow: 1, grin: 0.5 } : { gx: 1, gy: 0.4, tilt: 0.06, brow: 0.5, grin: 0.4 });
        if (guest > 0 && t - m.hop[1] < 0.45) N({ y: 40 * guest, tall: 0.9, open: 0.7 });
        break;
      }
      case 'try':
        if (m.tries === 'cold') {
          // on tiptoe, leaf first
          D({ x: n.x - 190, lean: 0.16, rx: 128, ry: -150, gx: 1, gy: 0.2, brow: 1, grin: 1, y: 6 * abs(sin(a * 12)) });
          if (m.mind === 'cold' && a > 0.5) N({ droop: 0, gy: -0.9, grin: 0.6, open: 0.4 });
        } else {
          const j = a / 0.75;
          D({ x: mix(270, n.x - 165, smooth(j)), y: 170 * arc(j), rx: 100, ry: -190, lx: -100, ly: -190, grin: 1, open: 0.9, gx: 1, gy: 0.9, brow: 1, squash: a > 0.75 ? 0.4 * bell((a - 0.75) / 0.3) : -0.1 });
          leaf.loose = true;
        }
        break;
      case 'miss':
        D({ x: n.x - 190, brow: -0.6, grin: -0.1, gx: 1, gy: 0.4, tilt: 0.15, hy: 8, rx: 110, ry: -140, open: a > 0.9 && a < 1.4 ? 0.3 : 0 });
        if (m.mind === 'splash') {
          // politely, out from under it, and straight back in
          N({ x: a < 0.9 ? PUDDLE + 60 : PUDDLE - 20, tilt: a < 0.9 ? 0.2 * sin(a * 18) * (1 - a) : n.tilt });
        } else {
          // the splash went everywhere
          N({ tuck: a < 1 ? 0.95 : 0, x: 900 });
          leaf.loose = true;
        }
        break;
      case 'jam':
        if (m.mind === 'cold') {
          D({ x: 718, rx: 78, ry: -146, lx: -66, ly: -62 - 40 * host, gx: 1, gy: 0.2, grin: 1, tilt: 0.12, open: 0.2 + 0.4 * host, squash: -0.05 + 0.2 * host, lid: host > 0.4 ? 1 : 0 });
          leaf.a = 0.05 * sin(t * 1.6) + 0.2 * wave(t - m.hop[0], 13);
          N({ x: 900, tall: 0.2 + 0.7 * guest, y: 22 * guest, droop: 0, gx: -1, gy: guest > 0.2 ? -0.9 : -0.4, grin: 1, open: 0.15 + 0.6 * guest, lid: guest > 0.3 ? 0 : 0.35, lx: -88, ly: -40, rx: 2, ry: -36, tilt: 0.1 * sin(t * 1.9) });
        } else {
          D({ x: 866, y: 74 * host, rx: 98, ry: -150 - 50 * host, lx: -98, ly: -150 - 50 * host, grin: 1, open: 0.4 + 0.5 * host, gx: 1, gy: 0.1, brow: 1, squash: 0.35 * max(0, wave(t - m.hop[0] - 0.42, 18)) });
          N({ x: PUDDLE - 10, y: 84 * guest, tall: 0.7, tilt: 0.24 * sin(t * 5), gx: -1, gy: -0.2, grin: 1, open: 0.5 + 0.4 * guest, lx: -92, ly: -92 - 30 * guest, rx: 32, ry: -92 - 30 * guest, tuck: 0 });
          leaf.loose = true;
        }
        break;
      case 'sun': {
        // it stops. A look up, and one jump together, because why not
        const up = arc((a - 0.7) / 0.56), shake = a < 0.6 ? sin(a * 52) : 0;
        D({ x: m.mind === 'cold' ? 734 : 866, y: 90 * up, tilt: 0.12 * shake, gx: 0.2, gy: a > 1.3 ? 0 : -1, grin: 1, open: 0.5, brow: 1, rx: 98, ry: -160 - 40 * up, lx: -98, ly: -160 - 40 * up, squash: 0.4 * max(0, wave(a - 1.26, 16)) });
        N({ x: m.mind === 'cold' ? 910 : PUDDLE - 10, y: 100 * up, tilt: 0.2 * shake, tall: 0.7, droop: 0, gx: -0.3, gy: a > 1.3 ? 0 : -1, grin: 1, open: 0.5, lid: 0, lx: -94, ly: -96 - 26 * up, rx: 34, ry: -96 - 26 * up });
        leaf.loose = true;
      }
    }
    if (m.since('dot') < 0.5) d.squash += 0.35 * wave(m.since('dot'), 21);
    const mouthing = 0.16 + 0.34 * abs(sin(t * 14));
    if (this.speaker === 'nib') n.open = max(mouthing, n.open * 0.5);
    const dx = this.dot.v.x, nx = this.nib.v.x;
    this.dot.step(d, dt);
    this.nib.step(n, dt);
    this.walkD = stride(this.walkD, this.dot.v.x - dx, dt, 38);
    this.walkN = m.mind === 'cold' && m.phase !== 'jam' ? Math.round(this.walkN) : stride(this.walkN, this.nib.v.x - nx, dt, 27);
    this.earV += ((-0.0012 * this.dot.d.x - 0.0012 * this.dot.d.y - this.ear) * 110 - this.earV * 6) * dt;
    this.ear = clamp(this.ear + this.earV * dt, -0.7, 0.7);

    const v = this.dot.v, held = { x: v.x + v.rx, y: GROUND + v.ry - v.y, a: leaf.a + v.lean * 0.7 + 0.03 * sin(t * 1.4) };
    // let go of, it turns over and becomes a boat in the small puddle
    const to = leaf.loose ? { x: POOL - 30, y: GROUND - 214, a: PI } : held, q = 1 - exp(-dt * (leaf.loose ? 5 : 16));
    this.leaf.x += (to.x - this.leaf.x) * q;
    this.leaf.y += (to.y - this.leaf.y) * q;
    this.leaf.a += (to.a - this.leaf.a) * q;
  }

  draw(mirrored: boolean) {
    const { p, m } = this, c = p.c, t = m.time, d = this.dot.v, n = this.nib.v, sun = this.sunny;
    c.drawImage(this.wet, 0, 0);
    if (sun > 0) { c.globalAlpha = sun; c.drawImage(this.dry, 0, 0); c.globalAlpha = 1; }
    c.save();
    if (mirrored) { c.translate(1280, 0); c.scale(-1, 1); }
    if (sun > 0) ['#ff7d7d', '#ffb65c', '#ffe873', '#8fe08a', '#7cc8ff', '#b99bff'].forEach((col, i) => {
      c.globalAlpha = 0.72 * sun;
      c.strokeStyle = col;
      c.lineWidth = 19;
      c.beginPath();
      c.arc(640, 760, 640 - i * 18, PI * 1.06, PI * (1.06 + 0.88 * smooth((m.age - 0.15) / 1.2)));
      c.stroke();
      c.globalAlpha = 1;
    });
    this.pool(POOL, 96);
    this.pool(PUDDLE, 158);
    const blinkD = bell(((t % 4.1) - 3) / 0.15), blinkN = bell(((t % 3.7) - 2.1) / 0.14);
    const flipped = abs(this.leaf.a) > 1.4;
    if (flipped) this.leafAt();
    drawDot(p, d, this.walkD, blinkD, this.ear);
    drawNib(p, n, this.walkN, blinkN, 0.25 * wave(m.since('nib'), 18) + 0.012 * sin(t * 2));
    if (!flipped) {
      this.leafAt();
      if (m.phase !== 'sun') { p.oval(d.x + d.rx, GROUND + d.ry - d.y, 15, 14, '#b8483f'); p.oval(d.x + d.rx, GROUND + d.ry - d.y - 1, 12, 11, '#ff8f7a'); }
    }
    this.splashes(d, n);
    if (sun < 1) this.rain(1 - sun);
    // sharing means tipping it, and tipping it means somebody gets a noseful
    const tip = t - m.hop[0];
    if (m.phase === 'jam' && m.mind === 'cold' && tip < 0.6) for (let i = 0; i < 5; i++) {
      const u = clamp((tip - i * 0.05) / 0.4);
      if (u > 0 && u < 1) p.oval(d.x - 34 - i * 6, mix(GROUND - 330, GROUND - 170, u * u), 6, 11, '#bfe9ff');
    }
    c.restore();
  }
  private leafAt() { drawLeaf(this.p, this.leaf.x, this.leaf.y, this.leaf.a, this.m.phase === 'sun' ? 0 : (this.m.time * 1.1) % 1); }
  private pool(x: number, r: number) {
    const { p } = this, t = this.m.time;
    p.oval(x, GROUND + 12, r, r * 0.19, '#2f6f92aa');
    p.oval(x - 4, GROUND + 10, r * 0.93, r * 0.155, '#8fd0ec');
    p.oval(x - r * 0.3, GROUND + 5, r * 0.34, r * 0.035, '#ffffff9c');
    if (this.sunny < 0.6) for (let i = 0; i < 3; i++) {
      const u = (t * 1.3 + i / 3) % 1, at = x + r * 0.62 * sin(i * 2.4 + Math.floor(t * 1.3 + i / 3) * 1.7);
      p.c.globalAlpha = 1 - u;
      p.c.strokeStyle = '#fff';
      p.c.lineWidth = 3;
      p.c.beginPath();
      p.c.ellipse(at, GROUND + 9, 5 + 24 * u, 1.5 + 5 * u, 0, 0, 2 * PI);
      p.c.stroke();
      p.c.globalAlpha = 1;
    }
  }
  private splashes(d: ZigPose, n: NibPose) {
    const { p, m } = this, t = m.time;
    const burst = (x: number, age: number, big: number) => {
      if (age < 0 || age > 0.62) return;
      const u = age / 0.62;
      for (let i = 0; i < 11; i++) {
        const a = PI * (0.08 + 0.84 * (i / 10)), far = big * (0.7 + 0.3 * sin(i * 5));
        p.oval(x - cos(a) * far * u, GROUND - sin(a) * far * 1.25 * u + 210 * u * u * (big / 150), 10 * (1 - u) + 2, 13 * (1 - u) + 2, i % 3 ? '#a9e2fb' : '#ffffff');
      }
    };
    if (m.mind === 'splash' && m.phase !== 'sun') {
      const beat = (t * 5.2) / PI;
      if (m.phase === 'pause') burst(n.x, ((beat % 1) * PI) / 5.2, 62);
      if (m.phase === 'jam') { burst(n.x, t - m.hop[1] - 0.4, 170); burst(d.x, t - m.hop[0] - 0.4, 170); }
    }
    if ((m.phase === 'try' || m.phase === 'miss') && m.tries === 'splash') burst(d.x + 30, (m.phase === 'miss' ? 1.15 : 0) + m.age - 0.75, 190);
  }
  private rain(on: number) {
    const { p, m } = this, t = m.time, L = this.leaf, up = abs(L.a) < 1;
    p.c.globalAlpha = 0.62 * on;
    let path = '';
    for (let i = 0; i < 84; i++) {
      const speed = 760 + ((i * 53) % 240), x = ((i * 197.3) % 1340) - 30, y = ((t * speed + i * 311) % 860) - 40;
      // nothing falls through a leaf
      if (up && abs(x - L.x) < 168 && y > L.y - 200) continue;
      if (y > GROUND + 14 + ((i * 31) % 70)) continue;
      path += `M${x} ${y} l-3 26 `;
    }
    p.line(path, '#e6f7ff', 3.5);
    p.c.globalAlpha = 1;
    if (up) for (let i = 0; i < 4; i++) {
      const u = (t * 2.3 + i * 0.27) % 1, x = L.x + 120 * sin(i * 3.3 + Math.floor(t * 2.3 + i * 0.27));
      p.oval(x, L.y - 216 + abs(x - L.x) * 0.32 - 24 * arc(u), 3.5, 3.5, '#eefaff');
    }
  }

  rects(): Record<string, Rect> {
    const m = this.m, d = this.dot.v, n = this.nib.v;
    const out: Record<string, Rect> = { dot: [d.x - 105, 330, 250, 400], nib: [n.x - 110, 420, 220, 235], puddle: [935, 662, 300, 118] };
    if (m.phase === 'pause') out.pool = [POOL - 95, 610, 200, 150];
    return out;
  }
}
