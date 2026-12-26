import { ZIG } from '../chars/creature';
import type { Colour, Paint } from '../show/paint';
import { bell, clamp, mix, smooth, wave } from '../show/toy';

/** Where everybody's feet go. */
export const GROUND = 706;
const { sin, cos, PI, abs, max, hypot, sqrt } = Math;
const cream = '#fff8d3', gold = '#ffcc47', ink = '#2a1b40';

/**
 * A puppet's joints, each on its own little spring. A pose only says where the joints would like to
 * be, so a touch can interrupt any movement and the body carries on from wherever it was.
 */
export class Rig<K extends string> {
  v: Record<K, number>;
  d: Record<K, number>;
  constructor(at: Record<K, number>, private soft: Partial<Record<K, number>> = {}) {
    this.v = { ...at };
    this.d = Object.fromEntries(Object.keys(at).map((k) => [k, 0])) as Record<K, number>;
  }
  step(to: Record<K, number>, dt: number) {
    for (const k in this.v) {
      const stiff = this.soft[k] ?? 170;
      this.d[k] += ((to[k] - this.v[k]) * stiff - this.d[k] * sqrt(stiff) * 1.36) * dt;
      this.v[k] += this.d[k] * dt;
    }
  }
}

const eye = (p: Paint, x: number, y: number, r: number, dx: number, dy: number, lid: number, lash = ink) => {
  if (lid > 0.8) {
    // shut and content
    p.line(`M${x - r * 0.8} ${y + r * 0.15} Q${x} ${y - r * 0.65} ${x + r * 0.8} ${y + r * 0.15}`, lash, r * 0.27);
    return;
  }
  p.at(x, y, 0, 1, 1 - lid * 0.72);
  p.oval(0, 0, r, r * 1.14, '#fffdfa');
  const px = clamp(dx, -1, 1) * r * 0.36, py = clamp(dy, -1, 1) * r * 0.4;
  p.oval(px, py, r * 0.64, r * 0.72, ink);
  p.oval(px - r * 0.2, py - r * 0.28, r * 0.24, r * 0.24, '#fff');
  p.oval(px + r * 0.24, py + r * 0.26, r * 0.1, r * 0.1, '#a9a6e8');
  p.end();
};
/** grin -1 (down) to 1 (up); open 0 to 1. */
const mouth = (p: Paint, x: number, y: number, w: number, grin: number, open: number) => {
  if (open > 0.14) {
    const up = grin * w * 0.22;
    p.path(`M${x - w} ${y - up} Q${x} ${y + up * 0.4} ${x + w} ${y - up} Q${x + w * 0.8} ${y + w * 1.7 * open} ${x} ${y + w * 1.8 * open} Q${x - w * 0.8} ${y + w * 1.7 * open} ${x - w} ${y - up}Z`, ink);
    if (open > 0.35) p.oval(x, y + w * 1.35 * open, w * 0.5, w * 0.36 * open, '#fc8a83');
  } else p.line(`M${x - w} ${y - grin * w * 0.35} Q${x} ${y + grin * w * 0.95} ${x + w} ${y - grin * w * 0.35}`, ink, w * 0.24);
};
/** An arm bends at the elbow by however much longer it is than the reach. */
const arm = (p: Paint, sx: number, sy: number, hx: number, hy: number, out: number, long: number, outer: Colour, inner: Colour, w: number) => {
  const d = max(1, hypot(hx - sx, hy - sy));
  const bend = sqrt(max(0, long * long - d * d));
  const ex = (sx + hx) / 2 + bend * 0.62 * out, ey = (sy + hy) / 2 + bend * 0.4;
  const d1 = `M${sx} ${sy} Q${ex} ${ey} ${hx} ${hy}`;
  p.line(d1, outer, w);
  p.line(d1, inner, w - 6);
};

/* ---------- Zig ---------- */
export type ZigKey = 'x' | 'y' | 'lean' | 'squash' | 'hx' | 'hy' | 'tilt' | 'lx' | 'ly' | 'rx' | 'ry' | 'gx' | 'gy'
  | 'lid' | 'wink' | 'brow' | 'grin' | 'open' | 'palm';
export type ZigPose = Record<ZigKey, number>;
export const ZIG_REST: ZigPose = {
  x: 300, y: 0, lean: 0, squash: 0, hx: 0, hy: 0, tilt: 0, lx: -74, ly: -88, rx: 74, ry: -88,
  gx: 0.9, gy: 0.1, lid: 0, wink: 0, brow: 0.2, grin: 0.6, open: 0, palm: 0,
};
export function drawZig(p: Paint, z: ZigPose, aerial: number, walk: number, blink: number) {
  const { fur, skin, dark } = ZIG, edge = '#187c79';
  p.oval(z.x, GROUND + 3, max(34, 80 - z.y * 0.2), 13, '#2a164466');
  p.at(z.x, GROUND);
  const low = z.squash * 16;
  for (const s of [-1, 1]) {
    const lift = max(0, sin(walk * PI + (s > 0 ? PI : 0))) * 24;
    const tuck = clamp(z.y / 150) * 20;
    const foot = s * (28 + max(0, z.squash) * 12) + lift * 0.3, toe = -13 - z.y - lift + tuck;
    const leg = `M${s * 23 + z.lean * 48} ${-74 - z.y + low} Q${s * 38 + z.lean * 20} ${-42 - z.y + low * 0.6 - lift * 0.5} ${foot} ${toe}`;
    p.line(leg, edge, 33);
    p.line(leg, fur, 26);
    p.oval(foot + 5, toe + 3, 23, 12, edge);
    p.oval(foot + 5, toe + 1, 20, 9.5, fur);
  }
  p.at(0, -z.y + low, z.lean, 1 + 0.13 * z.squash, 1 - 0.15 * z.squash);
  p.path('M-48 -158 Q-66 -44 0 -40 Q66 -44 48 -158Z', p.grad(-158, -40, edge, fur), edge, 4);
  p.oval(0, -86, 33, 36, skin);
  p.at(z.hx, -214 + z.hy, z.tilt);
  // the aerial has a mind of its own and is always a beat late
  p.at(0, -62, aerial);
  p.line('M0 4 L-13 -20 L11 -33 L-4 -59', edge, 10);
  p.oval(-4, -60, 14, 14, '#dd8143');
  p.oval(-4, -63, 13, 13, gold);
  p.star(-8, -68, 6, cream);
  p.end();
  p.path('M-70 4 Q-74 -73 -53 -60 L-37 -91 L-19 -60 L3 -94 L20 -58 L39 -89 L54 -58 Q76 -68 70 7 Q70 86 0 86 Q-70 86 -70 4Z',
    p.grad(-83, 85, '#abffd8', fur, '#39ba9d'), edge, 4);
  const look = z.gx * 7;
  p.oval(look * 0.6, 43, 55, 35, skin);
  for (const s of [-1, 1]) {
    const lid = max(blink, s < 0 ? max(z.lid, z.wink) : z.lid);
    eye(p, s * 27 + look, -3, 23, z.gx, z.gy, lid, dark);
    p.line(`M${s * 27 + look - 14} ${-37 - z.brow * 10 + s * min0(z.brow) * 9} q14 ${-7 - z.brow * 5} 28 ${-s * min0(z.brow) * 12}`, dark, 5.5);
    p.oval(s * 53 + look * 0.4, 30, 12, 8.5, '#ff9b8b');
  }
  mouth(p, look, 43, 23, z.grin, z.open);
  p.end();
  p.end();
  // arms go on last and plant their hands exactly where the pose says
  for (const s of [-1, 1]) {
    const cx = s * 44 * cos(z.lean) + 140 * sin(z.lean);
    const cy = -140 * cos(z.lean) + s * 44 * sin(z.lean) - z.y + low * 1.7;
    const hx = s < 0 ? z.lx : z.rx, hy = (s < 0 ? z.ly : z.ry) - z.y;
    arm(p, cx, cy, hx, hy, s, 118, edge, fur, 27);
    const big = s < 0 ? 1 + z.palm * 0.55 : 1;
    if (s < 0 && z.palm > 0.3) for (const f of [-1, 0, 1]) p.line(`M${hx + f * 9} ${hy} L${hx + f * 15} ${hy - 25 + abs(f) * 5}`, edge, 14);
    if (s < 0 && z.palm > 0.3) for (const f of [-1, 0, 1]) p.line(`M${hx + f * 9} ${hy} L${hx + f * 15} ${hy - 25 + abs(f) * 5}`, fur, 9);
    p.oval(hx, hy, 18 * big, 18 * big, edge);
    p.oval(hx, hy - 1, 15 * big, 15 * big, fur);
    if (s < 0 && z.palm > 0.3) p.oval(hx, hy, 9 * big, 9 * big, skin);
  }
  p.end();
}
const min0 = (n: number) => Math.min(0, n);

/* ---------- Nib: a small somebody who lives in a big shell ---------- */
export type NibKey = 'x' | 'y' | 'tuck' | 'tall' | 'lean' | 'tilt' | 'gx' | 'gy' | 'lid' | 'droop' | 'lx' | 'ly' | 'rx' | 'ry'
  | 'sit' | 'grin' | 'open';
export type NibPose = Record<NibKey, number>;
export const NIB_REST: NibPose = {
  x: 930, y: 0, tuck: 0, tall: 0, lean: 0, tilt: 0, gx: -0.8, gy: 0, lid: 0, droop: 0, lx: -74, ly: -34, rx: -22, ry: -34,
  sit: 0, grin: 0.4, open: 0,
};
export function drawNib(p: Paint, n: NibPose, walk: number, blink: number, stalk = 0, shadow = true) {
  const edge = '#a4571d', body = '#ffd45a';
  const hide = clamp(n.tuck), up = 34 * n.tall * (1 - hide) - 12 * n.sit;
  if (shadow) p.oval(n.x + 8, GROUND + 3, max(36, 82 - n.y * 0.16), 12, '#2a164466');
  p.at(n.x, GROUND - n.y);
  if (hide < 0.8) for (const i of [0, 1]) {
    const step = max(0, sin(walk * PI + i * PI)) * 13;
    const hip = i ? 12 : -26, foot = hip - 6 - n.sit * (i ? 46 : 36), toe = -7 - step - n.sit * 7;
    const leg = `M${hip} ${-38 - up} Q${hip - 4} ${-20 - up * 0.4} ${foot} ${toe}`;
    p.line(leg, edge, 19);
    p.line(leg, body, 13);
    p.oval(foot - 5, toe, 14, 9, edge, n.sit * 0.9);
    p.oval(foot - 5, toe - 1, 11, 6.5, body, n.sit * 0.9);
  }
  // the shell: it drops to the sand when the owner goes in
  p.at(24, -58 - up * 0.72 + 6 * hide, -n.lean * 0.4 + n.tilt * 0.12, 1 + 0.05 * hide, 1 - 0.05 * hide);
  p.path('M-58 46 Q-82 -10 -42 -50 Q6 -88 54 -44 Q86 -4 62 46 Q0 62 -58 46Z', p.grad(-72, 54, '#9fe4ff', '#4aa4f5', '#2b5fd0'), '#1d3478', 5);
  p.line('M40 34 Q-36 42 -36 -6 Q-32 -46 12 -42 Q50 -34 40 2 Q26 28 -4 16 Q-18 0 2 -10 Q16 -10 14 4', cream, 7);
  p.line('M-32 -48 Q4 -76 40 -48', '#d9f5ff', 5);
  for (const [x, y] of [[55, -16], [58, 12], [48, 36]]) p.oval(x, y, 4.5, 4.5, '#ffe17c');
  p.oval(-46, 14, 25 + 5 * hide, 33, '#152457');
  if (hide > 0.55) for (const s of [-1, 1]) {
    // only the eyes show, checking whether it is safe
    const r = 8 * smooth((hide - 0.55) / 0.3) * (1 - blink * 0.9);
    p.oval(-46 + s * 9, 10, 7.5, r, '#fffbe0');
    p.oval(-48 + s * 9 + n.gx * 2, 11, 4, r * 0.6, ink);
  }
  p.end();
  if (hide < 0.94) {
    p.at(mix(-32, 0, hide), mix(-58 - up, -46, hide), n.lean + n.tilt, 1 - 0.62 * hide);
    p.oval(6, 20, 36, 33, edge);
    p.oval(6, 19, 32, 29, body);
    const bobble = n.droop * 26;
    for (const s of [-1, 1]) {
      const ex = s * 21 - 4 + stalk * 20 + n.droop * s * 8, ey = -62 + bobble + s * stalk * 8;
      const stem = `M${s * 13} -20 Q${s * 17 + stalk * 8} ${-40 + bobble * 0.3} ${ex} ${ey + 12}`;
      p.line(stem, edge, 17);
      p.line(stem, body, 11);
    }
    p.path('M-44 2 Q-44 -34 0 -35 Q44 -34 44 2 Q42 36 0 37 Q-42 36 -44 2Z', p.grad(-34, 36, '#fff08c', body, '#ffb43f'), edge, 4);
    for (const s of [-1, 1]) {
      const ex = s * 21 - 4 + stalk * 20 + n.droop * s * 8, ey = -62 + bobble + s * stalk * 8;
      p.oval(ex, ey, 22, 24, edge);
      p.oval(ex, ey, 19.500, 21.500, body);
      eye(p, ex, ey, 16.5, n.gx, n.gy, max(blink, n.lid));
      p.oval(s * 30 - 5, 8, 9, 6.5, '#ff9a6b');
    }
    mouth(p, -6, 8, 14, n.grin, n.open);
    p.end();
  }
  if (hide < 0.6) for (const s of [0, 1]) {
    const sx = s ? -4 : -52, sy = -40 - up, hx = s ? n.rx : n.lx, hy = (s ? n.ry : n.ly) - up;
    arm(p, sx, sy, hx, hy, s ? 1 : -1, 50, edge, body, 17);
    p.oval(hx, hy, 13.5, 13.5, edge);
    p.oval(hx, hy - 1, 10.5, 10.5, '#fff08c');
  }
  p.end();
}

/* ---------- things ---------- */
export const DRUM_TOP = 112;
export function drawDrum(p: Paint, x: number, since: number, force: number, glow = 0, shadow = true) {
  const dip = wave(since, 34) * force;
  if (shadow) p.oval(x, GROUND + 4, 88, 14, '#2a164466');
  if (glow > 0.02) p.halo(x, GROUND - 64, 190, `#ffe28c${hex(glow * 190)}`, 150);
  p.at(x, GROUND, 0, 1 + 0.05 * dip, 1 - 0.07 * dip);
  p.path('M-74 -104 Q-66 -34 -56 -10 Q0 16 56 -10 Q66 -34 74 -104Z', p.grad(-104, 6, '#ff8a5c', '#e5405f', '#96245e'), '#5c1748', 5);
  p.line('M-70 -78 L-46 -22 L-22 -80 L2 -14 L26 -80 L49 -22 L70 -78', '#ffe1a0', 6);
  p.line('M-60 -20 Q0 6 60 -20', gold, 9);
  p.oval(0, -106, 78, 23, '#5c1748');
  p.oval(0, -109, 74, 20, gold);
  p.oval(0, -110 + dip * 5, 66, 15.500, '#fff3d0');
  p.oval(-8, -112 + dip * 7, 34, 7, '#ffffffb0');
  p.end();
  // rings of sound: as wide as the hit was hard
  if (since < 0.62) for (const lag of force > 0.8 ? [0, 0.1, 0.2] : [0]) {
    const u = (since - lag) / (0.42 + 0.2 * force);
    if (u <= 0 || u >= 1) continue;
    p.c.globalAlpha = 1 - u;
    p.at(x, GROUND - DRUM_TOP, 0, 1, 0.34);
    p.c.strokeStyle = force > 0.8 ? '#fff6c2' : '#ffe9ae';
    p.c.lineWidth = 10 * (1 - u) + 3;
    p.c.beginPath();
    p.c.arc(0, 0, 78 + (60 + 190 * force) * smooth(u), 0, 2 * PI);
    p.c.stroke();
    p.end();
    p.c.globalAlpha = 1;
  }
}
const hex = (n: number) => Math.round(clamp(n, 0, 255)).toString(16).padStart(2, '0');

/** A drumstick with a woolly end. Drawn from the hand; angle 0 points straight up. */
export function drawStick(p: Paint, x: number, y: number, a: number, size = 1, wool: 'red' | 'blue' = 'red') {
  p.at(x, y, a, size);
  p.line('M0 24 V-66', '#7d4526', 12);
  p.line('M0 22 V-64', '#f3b469', 7);
  const [dark, light, shine] = wool === 'red' ? ['#97295f', '#ff6f91', '#ffc3cf'] : ['#28519f', '#66b8ff', '#d3efff'];
  p.oval(0, -78, 23, 21, dark);
  p.oval(0, -79, 19.500, 17.500, light);
  p.oval(-6, -85, 7, 5, shine);
  p.end();
}
/** press: 0 plump, 1 sat on. */
export function drawCushion(p: Paint, x: number, y: number, a: number, size = 1, press = 0) {
  p.at(x, y, a, size * (1 + 0.12 * press), size * (1 - 0.36 * press));
  p.path('M-74 6 Q-88 -34 -58 -34 Q0 -48 58 -34 Q88 -34 74 6 Q86 34 56 32 Q0 42 -56 32 Q-86 34 -74 6Z', p.grad(-40, 36, '#d7a2ff', '#9a5cf0', '#6231b4'), '#43207f', 5);
  p.line('M-56 -20 Q0 -34 56 -20', '#efd6ff', 5);
  for (const s of [-1, 1]) {
    p.oval(s * 77, -30, 9, 9, gold);
    p.oval(s * 75, 28, 9, 9, gold);
  }
  p.star(0, 0, 17, '#ffe58c');
  p.end();
}
/** A little pushcart. The handle is on the side of whoever has it now. */
export const CART = 34;
export function drawCart(p: Paint, x: number, turn: number, handle: number, since: number) {
  p.oval(x, GROUND + 4, 104, 12, '#2a164466');
  const jolt = wave(since, 26) * 3;
  p.line(`M${x + handle * 82} ${GROUND - 34 + jolt} Q${x + handle * 112} ${GROUND - 92} ${x + handle * 108} ${GROUND - 150}`, '#5c2f22', 14);
  p.line(`M${x + handle * 82} ${GROUND - 34 + jolt} Q${x + handle * 112} ${GROUND - 92} ${x + handle * 108} ${GROUND - 150}`, '#e0a066', 7);
  p.line(`M${x + handle * 108 - 17} ${GROUND - 152} h34`, '#5c2f22', 17);
  p.line(`M${x + handle * 108 - 17} ${GROUND - 152} h34`, '#ff8fa8', 10);
  p.path(`M${x - 96} ${GROUND - 40 + jolt} H${x + 96} Q${x + 100} ${GROUND - 18 + jolt} ${x + 84} ${GROUND - 18 + jolt} H${x - 84} Q${x - 100} ${GROUND - 18 + jolt} ${x - 96} ${GROUND - 40 + jolt}Z`, p.grad(GROUND - 40, GROUND - 16, '#7fe6d2', '#2f9d9a'), '#14505c', 4);
  for (const s of [-60, 60]) {
    p.oval(x + s, GROUND - 14, 20, 20, '#3a1f4d');
    p.oval(x + s, GROUND - 14, 14, 14, gold);
    for (const a of [0, PI / 2]) {
      const c = cos(turn + a) * 13, q = sin(turn + a) * 13;
      p.line(`M${x + s - c} ${GROUND - 14 - q} L${x + s + c} ${GROUND - 14 + q}`, '#a8612a', 4);
    }
    p.oval(x + s, GROUND - 14, 5, 5, '#3a1f4d');
  }
}

/* ---------- Dot, round as a ball ---------- */
export function drawDot(p: Paint, d: ZigPose, walk: number, blink: number, ears: number) {
  const fur = '#ff8f7a', skin = '#ffe9d6', dark = '#4a1f2b', edge = '#b8483f';
  p.oval(d.x, GROUND + 3, max(36, 82 - d.y * 0.2), 13, '#1a2c3a55');
  p.at(d.x, GROUND);
  const low = d.squash * 14;
  for (const s of [-1, 1]) {
    const lift = max(0, sin(walk * PI + (s > 0 ? PI : 0))) * 18;
    p.oval(s * 27 + lift * 0.3, -11 - d.y - lift, 25, 14, edge);
    p.oval(s * 27 + lift * 0.3, -13 - d.y - lift, 22, 11, fur);
  }
  p.at(0, -d.y + low, d.lean, 1 + 0.13 * d.squash, 1 - 0.15 * d.squash);
  p.oval(0, -74, 67, 61, edge);
  p.oval(0, -75, 63, 57, fur);
  p.oval(0, -62, 36, 32, skin);
  for (const [x, y, r] of [[-50, -78, 8], [49, -66, 9], [44, -96, 6]]) p.oval(x, y, r, r, skin);
  p.at(d.hx, -152 + d.hy, d.tilt);
  for (const s of [-1, 1]) {
    const flap = s * (0.44 + ears) + d.tilt * 0.4;
    p.oval(s * 49, -52, 19.500, 31, edge, flap);
    p.oval(s * 49, -52, 16, 27.500, fur, flap);
    p.oval(s * 49, -50, 8, 17, skin, flap);
  }
  p.oval(0, 0, 70, 59, edge);
  p.oval(0, -1, 66, 55, fur);
  for (const [x, y, r] of [[0, -45, 8], [-20, -40, 5], [21, -38, 6]]) p.oval(x, y, r, r, skin);
  const look = d.gx * 7;
  p.oval(look * 0.6, 26, 41, 25, skin);
  for (const s of [-1, 1]) {
    eye(p, s * 24 + look, -6, 20, d.gx, d.gy, max(blink, d.lid), dark);
    p.line(`M${s * 24 + look - 12} ${-35 - d.brow * 8 + s * min0(d.brow) * 8} q12 ${-6 - d.brow * 4} 24 ${-s * min0(d.brow) * 11}`, dark, 5);
    p.oval(s * 46 + look * 0.4, 18, 11, 8, '#ff6f7d88');
  }
  mouth(p, look, 24, 17, d.grin, d.open);
  p.end();
  p.end();
  for (const s of [-1, 1]) {
    const cx = s * 52 * cos(d.lean) + 88 * sin(d.lean), cy = -88 * cos(d.lean) + s * 52 * sin(d.lean) - d.y + low * 1.4;
    const hx = s < 0 ? d.lx : d.rx, hy = (s < 0 ? d.ly : d.ry) - d.y;
    arm(p, cx, cy, hx, hy, s, 84, edge, fur, 25);
    p.oval(hx, hy, 16, 16, edge);
    p.oval(hx, hy - 1, 13, 13, fur);
  }
  p.end();
}
/** One big leaf on a stalk, held like an umbrella. x and y are where the hand is. */
export function drawLeaf(p: Paint, x: number, y: number, a: number, drip = 0) {
  p.at(x, y, a);
  p.line('M0 26 Q-7 -60 0 -158', '#1f5a3a', 13);
  p.line('M0 26 Q-7 -60 0 -158', '#7bc65c', 7);
  p.path('M-172 -112 Q-150 -206 -34 -226 Q-6 -244 10 -226 Q146 -212 176 -108 Q150 -128 122 -108 Q96 -132 62 -112 Q30 -136 0 -114 Q-34 -136 -62 -112 Q-96 -132 -122 -108 Q-150 -130 -172 -112Z',
    p.grad(-230, -108, '#a6ea6a', '#4fb84e', '#238352'), '#17543a', 5);
  for (const s of [-1, 1]) for (const k of [46, 96]) p.line(`M${s * 8} -218 Q${s * k} -190 ${s * (k + 20)} -128`, '#d6ffa055', 5);
  if (drip > 0.02) for (const s of [-122, 0, 122]) p.oval(s, -96 + 26 * drip, 6, 9, `#bfe9ff${hex(255 * (1 - drip))}`);
  p.end();
}

/** A driftwood rack: the cushion on its shelf, the spare stick in a shell pot below. */
export function drawRack(p: Paint, x: number) {
  p.oval(x, GROUND + 4, 88, 12, '#2a164466');
  for (const s of [-1, 1]) {
    p.line(`M${x + s * 66} ${GROUND} Q${x + s * 58} 580 ${x + s * 68} 452`, '#4f2d3c', 19);
    p.line(`M${x + s * 66} ${GROUND - 2} Q${x + s * 58} 580 ${x + s * 68} 454`, '#c08261', 11);
  }
  p.line(`M${x - 84} 456 Q${x} 466 ${x + 84} 454`, '#4f2d3c', 23);
  p.line(`M${x - 82} 454 Q${x} 464 ${x + 82} 452`, '#d99a70', 14);
}
export function drawPot(p: Paint, x: number) {
  p.path(`M${x - 40} 636 Q${x - 46} ${GROUND} ${x} ${GROUND} Q${x + 46} ${GROUND} ${x + 40} 636Z`, p.grad(634, GROUND, '#ffd9b8', '#f08d86', '#a84a77'), '#5c2450', 5);
  for (const s of [-18, 0, 18]) p.line(`M${x + s} 644 Q${x + s * 1.2} 672 ${x + s * 0.4} 698`, '#fff0d86b', 5);
}
export function drawStone(p: Paint, x: number) {
  p.oval(x, GROUND + 4, 74, 11, '#2a164455');
  p.path(`M${x - 64} ${GROUND} Q${x - 62} ${GROUND - 38} ${x - 8} ${GROUND - 38} Q${x + 60} ${GROUND - 38} ${x + 66} ${GROUND} Q${x} ${GROUND + 12} ${x - 64} ${GROUND}Z`,
    p.grad(GROUND - 38, GROUND + 6, '#cdb6e8', '#8d74bd', '#5b4790'), '#3b2b66', 4);
  p.line(`M${x - 44} ${GROUND - 27} Q${x - 6} ${GROUND - 34} ${x + 36} ${GROUND - 28}`, '#efe1ff', 5);
}
/** A musical note in a bubble, drifting from one friend to the other. */
export function drawNote(p: Paint, x: number, y: number, r: number, hue: number) {
  const c = ['#ffd45a', '#ff8fa8', '#7fe6d2', '#a6b8ff'][hue % 4];
  p.oval(x, y, r, r, `${c}5c`);
  p.c.strokeStyle = '#ffffffd9';
  p.c.lineWidth = 3;
  p.c.beginPath();
  p.c.arc(x, y, r, 0, 2 * PI);
  p.c.stroke();
  p.oval(x - r * 0.2, y + r * 0.32, r * 0.27, r * 0.2, '#fff', -0.3);
  p.line(`M${x + r * 0.04} ${y + r * 0.28} V${y - r * 0.46} Q${x + r * 0.42} ${y - r * 0.4} ${x + r * 0.34} ${y - r * 0.04}`, '#fff', r * 0.12);
  p.oval(x - r * 0.42, y - r * 0.46, r * 0.17, r * 0.12, '#fff', -0.7);
}

/** What Nib could be thinking: a small moving picture of each, using the same friends and things. */
export function drawThought(p: Paint, kind: 'play' | 'watch', x: number, y: number, t: number, born: number, said: boolean, toX: number, toY: number) {
  const pop = smooth(born / 0.22) + wave(born - 0.2, 17) * 0.13;
  if (pop <= 0) return;
  for (const [u, r] of [[0.52, 9], [0.7, 14]]) p.oval(mix(toX, x, u), mix(toY, y, u), r * pop, r * pop, '#fffdf4');
  const beat = said ? 1.07 + 0.04 * sin(t * 12) : 1 + 0.018 * sin(t * 3 + (kind === 'play' ? 0 : 2));
  p.at(x, y, 0, pop * beat);
  const puffs = [[-58, -34, 46], [0, -56, 50], [58, -34, 46], [76, 18, 40], [40, 56, 44], [-34, 58, 44], [-76, 18, 40]];
  for (const [a, b, r] of puffs) p.oval(a, b, r + 7, r + 7, said ? gold : '#7a5fb0');
  for (const [a, b, r] of puffs) p.oval(a, b, r, r, '#fffdf4');
  p.oval(0, 8, 84, 66, '#fffdf4');
  // as big as the cloud allows: on a phone this is a thumbnail
  p.at(kind === 'play' ? 4 : -4, kind === 'play' ? 66 : 64, 0, kind === 'play' ? 0.61 : 0.7);
  p.c.translate(0, -GROUND);
  if (kind === 'play') {
    const hit = (t * 1.6) % 1, down = bell(hit * 2.2);
    drawDrum(p, -52, hit * 0.62 - 0.12, 0.35);
    drawNib(p, { ...NIB_REST, x: 74, tall: 0.5, lean: -0.1, grin: 1, open: 0.4, lx: -86, ly: -62 + 26 * down, gy: 0.5 }, 0, 0, 0, false);
    drawStick(p, 74 - 86, GROUND - 79 + 26 * down, -1.05 - 0.7 * down, 0.62, 'blue');
  } else {
    drawCushion(p, 18, GROUND - 22, 0, 1, 0.8);
    drawNib(p, { ...NIB_REST, x: 14, y: 26, sit: 1, tilt: 0.12 * sin(t * 2.4), grin: 0.9, lid: 0.12, lx: -62, ly: -48, rx: -22, ry: -46, gy: -0.6 }, 0, 0, 0, false);
    const u = (t * 0.42) % 1;
    drawNote(p, mix(-150, -84, u), GROUND - 96 - 60 * sin(u * PI), 24, 1);
  }
  p.end();
  p.end();
}
