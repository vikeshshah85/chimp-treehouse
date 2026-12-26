import { arc, clamp, mix, smooth, wave } from '../show/toy';
import { CART, DRUM_TOP, drawCart, drawDrum, GROUND, NIB_REST, type NibPose, type ZigPose } from './cast';
import { Look, type Rect, type SetNib, type SetZig, type Spot } from './look';
import type { Turns } from './turns';

const { sin, abs, max, min } = Math;
const HOST = 480, GUEST = 812, SEAT = CART + DRUM_TOP - 4;

/** Share: a drum on a pushcart, and somebody small who is quite good at waiting, up to a point. */
export class TurnsView extends Look<Turns> {
  private wheel = 0;
  private handle = -1;
  protected drumY = CART;
  protected drumX = HOST;

  /** Nib's turn is a long time coming. The arms get heavier the longer it takes. */
  private waiting(): Partial<NibPose> {
    const m = this.m, t = m.time;
    const weary = clamp((m.phase === 'pause' || m.phase === 'plan' ? m.age / 9 : 0.35) + m.extra * 0.11);
    if (weary > 0.72) return { sit: 1, tall: -0.15, droop: 0.7, gx: -1, gy: 0.3, lid: 0.3, grin: -0.35, lx: -96, ly: -34, rx: -10, ry: -16, tilt: 0.05 * sin(t * 1.4) };
    const eager = abs(sin(t * 5)) * (1 - weary);
    return {
      tall: 0.95 - 0.8 * weary, y: 12 * eager, lean: -0.2, gx: -1, gy: t % 3.1 > 2.2 ? -0.7 : 0.4, grin: 0.8 - weary, open: 0.25 * (1 - weary), droop: 0.5 * weary,
      lx: -112, ly: mix(-84, -30, weary) + 5 * sin(t * 9), rx: -70, ry: mix(-20, -14, weary) + 5 * sin(t * 9 + 1),
    };
  }

  protected pose(Z: SetZig, N: SetNib, _z: ZigPose, _n: NibPose) {
    const m = this.m, t = m.time, a = m.age, breath = sin(t * 3.1);
    const host = arc((t - m.hop[0]) / 0.34), guest = arc((t - m.hop[1]) / 0.44);
    let drum = HOST;
    Z({ x: 290 });
    switch (m.phase) {
      case 'first':
        // showing off, rather well
        Z({ rx: 104, ry: -230, lx: -104, ly: -170 - 50 * abs(sin(t * 4)), grin: 1, open: 0.3 + 0.4 * host, brow: 0.8, y: 20 * host, tilt: 0.1 * sin(t * 4), gx: t % 2.4 > 1.5 ? 0 : 0.8, gy: 0.3, lean: 0.05 });
        N({ tall: 0.5 + 0.2 * abs(sin(t * 4)), lean: -0.12, gx: -1, gy: 0.4, grin: 0.8, lx: -84, ly: -48, rx: 26, ry: -96 + 30 * guest, tuck: a < 0.4 ? 0.8 : 0 });
        break;
      case 'pause': {
        // Finished. Isn't he? The stick hovers; he looks at the drum, at Nib, at you, and does nothing at all.
        const g = a % 4.2, you = g > 2.7, there = g > 1.3 && !you;
        Z({
          rx: 98, ry: -204 + 7 * sin(t * 5), lx: -86, ly: -112, lean: 0.08, hy: 3, gx: you ? 0 : there ? 1 : 0.9, gy: you ? 0.1 : there ? 0.35 : 0.95, tilt: you ? -0.15 : there ? 0.12 : 0.03,
          brow: you ? 1 : 0.4, grin: you ? 0.4 : 0.55, y: 10 * host,
        });
        N(this.waiting());
        break;
      }
      case 'plan':
        if (m.fair) {
          // pushing it over, slowly, because it is heavy and because he would quite like another go
          drum = HOST + 150 * smooth(a / 4);
          Z({ x: drum - 178, rx: 74, ry: -148, lx: 56, ly: -140, lean: 0.24, squash: 0.12 + 0.05 * breath, gx: 1, gy: 0.4, grin: 0.8, brow: 0.6, open: a % 1.4 < 0.35 ? 0.4 : 0.1 });
          N({ ...this.waiting(), tall: 1, y: 22 * abs(sin(t * 7)), grin: 1, open: 0.5 });
        } else {
          // the ceremony: a stretch, a twirl, both eyes shut, enormously pleased
          const twirl = a > 1.2 && a < 3.4;
          Z({
            rx: twirl ? 88 + 26 * sin(a * 13) : 92, ry: twirl ? -286 + 26 * Math.cos(a * 13) : -330, lx: -112, ly: -246 + 14 * sin(t * 6), lid: 1, wink: a % 1.7 > 1.1 ? 0 : 1, gx: 0.1, gy: 0.1, grin: 1, brow: 1,
            tilt: -0.14, hy: -8, lean: -0.12, squash: -0.1 + 0.1 * sin(a * 6), open: a < 0.6 ? 0.6 : 0.1,
          });
          N(this.waiting());
        }
        break;
      case 'hog': {
        const puzzled = a > 1.6;
        Z(puzzled
          ? { tilt: 0.24, brow: -0.35, grin: 0, gx: a % 3 > 2 ? 0 : 1, gy: 0.4, lx: -76 + 7 * sin(t * 13), ly: -264, rx: 96, ry: -130, hx: 7 }
          : { rx: 100, ry: -210, lx: -100, ly: -180, grin: 1, lid: 1, tilt: 0.1 * sin(t * 9), y: 12 * host, open: 0.3 });
        N(this.waiting());
        break;
      }
      case 'ask': {
        const stop = t - m.stopped < 0.75, w = wave(t - m.stopped, 16), you = a % 3 > 1.9;
        // one hand comes to rest on the cart. He could push it. Shall he?
        Z(stop ? { palm: 1, lx: -84, ly: -262, lean: 0.13 * w - 0.05, tilt: 0.2 * w, brow: 1, gx: 1, gy: 0.4, grin: 0.3, open: 0.3, rx: 84, ry: -100 }
          : { lx: -92, ly: -96, rx: 84, ry: -152 + (you ? 10 * abs(sin(t * 9)) : 0), lean: you ? 0.02 : 0.16, tilt: you ? 0.16 : 0.1, gx: you ? 0 : 1, gy: you ? 0.12 : 0.4, brow: 1, grin: 0.6 });
        N({ tall: 1.1, y: 14 * abs(sin(t * 6)), lean: -0.22, gx: -1, gy: -0.6, grin: 0.8, lx: -116, ly: -96 + 6 * sin(t * 10), rx: -72, ry: -20 + 6 * sin(t * 10) });
        break;
      }
      case 'roll': {
        // a good shove; the cart is faster than anybody expected, and Nib is on its way
        drum = GUEST;
        const shove = smooth(a / 0.2) - smooth((a - 0.5) / 0.4), bump = wave(a - 0.55, 15), jump = a - 0.72;
        Z({ x: 290 + 74 * shove, lean: 0.36 * shove, rx: 130, ry: -150 - 60 * smooth((a - 0.6) / 0.3), lx: -100, ly: -120 - 90 * smooth((a - 0.6) / 0.3), gx: 1, gy: 0.2, grin: 1, open: 0.6, brow: 1, y: 14 * abs(sin(a * 8)) * smooth((a - 0.7) / 0.2) });
        N(jump < 0
          ? { x: 940 + 26 * smooth((a - 0.4) / 0.2), lean: 0.24 * bump, tall: 0.5, gx: -1, gy: 0.5, grin: 1, open: 0.8, lx: -96, ly: -86, rx: -50, ry: -96 }
          : { x: GUEST + 12, y: SEAT + 105 * arc(jump / 0.56), tall: 0.9, gx: -0.4, gy: 0.9, grin: 1, open: 0.9, lx: -98, ly: -112, rx: 34, ry: -112, lean: -0.25 * arc(jump / 0.5) });
        break;
      }
      case 'bounce': {
        // too short to drum, so: this
        drum = GUEST;
        Z({
          x: 306, gx: 1, gy: -0.5 - 0.5 * guest, grin: 1, open: 0.2 + 0.5 * guest, brow: 0.9, squash: 0.3 - 0.2 * host, lean: 0.12, tilt: 0.1 * sin(t * 4),
          lx: -46, ly: -78 - 74 * host, rx: 52, ry: -78 - 74 * host,
        });
        N(this.airborne(guest));
        break;
      }
      case 'back': {
        drum = GUEST;
        // he is waiting beautifully. It is taking everything he has.
        const you = a % 2.8 > 2;
        Z({
          x: 330 + 5 * sin(t * 23) * (a % 1.6 > 1 ? 1 : 0), rx: 122, ry: -122 + 6 * sin(t * 8), lx: -40, ly: -86, squash: 0.12 + 0.12 * sin(t * 9), gx: you ? 0 : 1, gy: you ? 0.1 : -0.1, brow: 1, grin: 0.35,
          tilt: 0.12, lean: 0.14, y: 7 * abs(sin(t * 9)),
        });
        N({ ...this.airborne(guest), gx: guest > 0.1 ? -0.3 : -1, gy: 0.3 });
        break;
      }
      case 'return': {
        drum = 640;
        const push = smooth(a / 0.2) - smooth((a - 0.6) / 0.4), off = arc(a / 0.42);
        Z({ x: 420, rx: 112, ry: -200, lx: -104, ly: -220, grin: 1, open: 0.6, brow: 1, gx: 1, gy: 0.3, y: 22 * abs(sin(a * 7)) });
        N({ x: a < 0.3 ? 930 : 816, y: a < 0.42 ? SEAT * (1 - smooth(a / 0.42)) + 60 * off : 0, lean: -0.3 * push, tall: 0.7, lx: -106, ly: -70, rx: -86, ry: -52, gx: -1, gy: 0, grin: 1, open: 0.6 });
        break;
      }
      case 'thanks':
        drum = 640;
        this.highFive(Z, N);
    }
    return drum;
  }
  private airborne(guest: number): Partial<NibPose> {
    const land = max(0, wave(this.m.time - this.m.hop[1] - 0.44, 20));
    return {
      x: GUEST + 12, y: SEAT + 104 * guest, tall: 0.55 + 0.6 * guest - 0.5 * land, gx: -0.3, gy: guest > 0.4 ? -0.9 : 0.6, grin: 1, open: 0.3 + 0.6 * guest, lid: guest > 0.75 ? 1 : 0,
      lx: -84 - 20 * guest, ly: -58 - 62 * guest, rx: 14 + 24 * guest, ry: -58 - 62 * guest, droop: -0.2 * guest + 0.3 * land, lean: 0.08 * sin(this.m.time * 3),
    };
  }

  protected strikes() { return ['first', 'pause', 'hog'].includes(this.m.phase) || this.m.finale; }
  protected hands(): Spot {
    const m = this.m, v = this.zig.v;
    if (m.phase === 'thanks' || m.phase === 'bounce') return { x: v.x + v.lx, y: GROUND + v.ly - v.y, a: -0.5 };
    const over = ['roll', 'back', 'return'].includes(m.phase) || (m.phase === 'plan' && m.fair) || m.phase === 'ask';
    if (over) return { x: v.x + v.lx, y: GROUND + v.ly - v.y, a: -0.9 };
    return { x: v.x + v.rx, y: GROUND + v.ry - v.y, a: m.phase === 'plan' ? m.age * 13 * (m.age > 1.2 && m.age < 3.4 ? 1 : 0) : m.phase === 'pause' ? 0.9 : 0.4 };
  }
  private was = HOST;
  protected things() {
    this.wheel += (this.drumX - this.was) / 20;
    this.was = this.drumX;
    const want = this.m.at === 'guest' ? 1 : -1;
    this.handle += (want - this.handle) * 0.03;
  }
  protected drum(glow: number) {
    const m = this.m, t = m.time, bounced = this.m.at === 'guest';
    const landed = t - m.hop[1] - 0.4;
    // the drum gives a little under anybody who lands on it
    const since = bounced ? (landed < 0 ? 9 : landed) : t - m.hit;
    drawCart(this.p, this.drumX, this.wheel, this.handle, since);
    this.p.at(0, -CART);
    drawDrum(this.p, this.drumX, since, bounced ? 0.5 : m.force, glow, false);
    this.p.end();
  }

  protected places() {
    const m = this.m, out: Record<string, Rect> = {}, d = this.drumX;
    const nib = this.nib.v, up = m.at === 'guest' && m.phase !== 'roll';
    out.zig = [min(this.zig.v.x, 420) - 95, 290, 190, 430];
    if (up) {
      out.cart = [d - 105, 560, 210, 186];
      out.nib = [nib.x - 115, 300, 230, 250];
    } else {
      out.drum = [d - 88, 500, 176, 148];
      out.cart = [d - 105, 648, 210, 124]; // from the bottom of the drum to below the wheels
      out.nib = [nib.x - 115, 455, 230, 275];
    }
    return out;
  }
}
void NIB_REST;
