// Seconds throughout. All poses, light and shadows sample the same simulation.
export const clamp = (n: number, a = 0, b = 1) => Math.max(a, Math.min(b, n));
export const mix = (a: number, b: number, u: number) => a + (b - a) * u;
export const smooth = (v: number) => { const u = clamp(v); return u * u * (3 - 2 * u); };
export const bell = (v: number) => Math.sin(Math.PI * clamp(v));
export const arc = (v: number) => 4 * clamp(v) * (1 - clamp(v));
export const wave = (t: number, speed = 24) => t < 0 ? 0 : Math.sin(t * speed) * Math.exp(-5 * t);

export type Role = 'fish' | 'crab';
type Phase = 'ready' | 'toss' | 'caught' | 'return';
type Hat = { x: number; y: number; angle: number; size: number; flex: number };
type Cue = 'push' | 'land' | 'peek' | 'send' | 'catch' | 'help';

export const floor = 697;
export const zigX = 1074;
const leap = .34;
const flight = .68;
const launch = leap + .12;

export class Toy {
  time = 0;
  phase: Phase = 'ready';
  age = 0;
  near = false;
  light = 0;
  velocity = 0;
  private jumpAt = -10;
  private nextJump = false;
  private armed = false;
  private combined = false;
  private posed = false;
  private takeoff!: Hat;
  private wind = 0;
  private gust = 0;
  private aim = 0;
  private steer = 0;
  private flickAt = -10;
  private flickSide = 1;
  private tossLength = 1;
  private turn = 1;
  private lastRole?: Role;
  private aloneSince = 0;
  private assisted = false;
  last = { fish: -10, crab: -10, zig: -10 };
  jumps = 0;
  launches = 0;
  constructor(private cue: (cue: Cue) => void, private readonly solo = true, readonly delay = .54) {}

  get jump() { return this.time - this.jumpAt; }
  get first():Role {return this.turn===1?'fish':'crab';}
  get lamp() {return Math.round(this.steer/32);}
  get missing(): Role | undefined {
    if (this.phase !== 'ready' || this.combined) return;
    if (this.armed) return 'fish';
    if (this.near) return 'crab';
  }
  get idle() { return this.time - Math.max(0, this.last.crab, this.last.fish); }
  get hint() {
    if (this.assisted || !this.missing) return 0;
    return smooth((this.time - this.aloneSince - 3.5) / .45);
  }
  get peek() { return this.phase === 'caught' ? smooth((this.age - this.delay) / .19) : 0; }
  get recoil() { return this.phase === 'caught' ? wave(this.age, 21) : 0; }
  get puff() { return this.phase === 'caught' ? smooth((this.age - this.delay - .65) / .32) : 0; }

  // A finger can swim the light up and down. No drag is needed for the trick.
  swim(dy: number) { this.aim = clamp(dy, -94, 64); }

  // Bat a hat in free flight, or lift one side to see who's underneath.
  flick(x: number) {
    this.flickSide = x < this.hat.x ? -1 : 1;
    this.flickAt = this.time;
  }
  get flickLift() { return bell((this.time - this.flickAt) / .48); }

  tap(role: Role, auto = false) {
    if (!auto) {
      if (this.lastRole !== role) this.aloneSince = this.time;
      this.lastRole = role;
    }
    this.last[role] = this.time;
    if (role === 'fish') {
      this.near = !this.near;
      this.velocity += this.near ? 1.8 : -1.8;
      if (this.phase === 'toss') this.gust = this.near ? 1 : -1;
    } else {
      if (this.jump >= 1.17) this.hop();
      else if (this.jump > leap) this.nextJump = true; // buffer at most one
      if (this.phase === 'ready') this.armed = true;
    }
    if (this.phase !== 'ready' || this.combined || !this.armed || !this.near) return;
    // Keep the contribution indefinitely. If the little hop has already peaked,
    // the crab loads its legs again for the launch, even for a very late fish.
    this.combined = true;
    this.turn = role === 'fish' ? -1 : 1;
    if (this.jump >= 1.17) this.hop();
    else if (this.jump >= launch) this.nextJump = true;
  }

  private hop() {
    this.jumps++;
    this.jumpAt = this.time;
    this.nextJump = false;
  }

  step(dt: number) {
    const prev = this.jump;
    this.time += dt;
    this.age += dt;
    this.velocity += ((Number(this.near) - this.light) * 98 - 14 * this.velocity) * dt;
    this.light += this.velocity * dt;
    this.steer += (this.aim - this.steer) * (1 - Math.exp(-dt * 15));
    this.wind += (this.gust - this.wind) * (1 - Math.exp(-dt * 8));
    if (this.nextJump && this.jump >= 1.17 && this.phase !== 'return') this.hop();
    if (prev < leap && this.jump >= leap) this.cue('push');
    if (this.phase === 'ready') {
      if (this.combined && prev < launch && this.jump >= launch) {
        this.takeoff = this.onCrab();
        this.launches++;
        this.phase = 'toss';
        this.age = this.wind = this.gust = 0;
        this.tossLength = 1.06 + .25 * this.light;
        this.armed = this.combined = false;
      } else if (this.solo && this.missing && !this.assisted && this.time - this.aloneSince > 7) {
        this.assisted = true;
        this.cue('help');
        this.tap(this.missing, true);
      }
    } else if (this.phase === 'toss') {
      if (this.age >= this.tossLength) {
        this.phase = 'caught';
        this.age = 0;
        this.posed = false;
        this.cue('land');
      }
    } else if (this.phase === 'caught') {
      if (!this.posed && this.peek > .5) {
        this.posed = true;
        this.cue('peek');
      }
      if (this.age > this.delay + .97) {
        this.takeoff = this.onZig();
        this.phase = 'return';
        this.age = 0;
        this.cue('send');
      }
    } else if (this.age >= .82) {
      this.phase = 'ready';
      this.near = this.assisted = false;
      this.lastRole = undefined;
      this.age = 0;
      this.cue('catch');
    }
  }

  get fish() {
    const u = this.light, t = this.time, pulse = wave(t - this.last.fish);
    const x = 234 + 146 * u + 11 * Math.sin(t * 1.7) - 15 * pulse;
    const y = 608 + this.steer - 39 * Math.sin(2.6 * u) + 11 * Math.sin(t * 2.9);
    const bulbX = x + 107 - 6 * this.velocity + 9 * Math.sin(t * 3.3);
    return { x, y, bulbX, bulbY: y - 96 + 9 * Math.sin(t * 3.8) + 12 * pulse, pulse };
  }

  crab(t = this.jump) {
    const walk = this.time * 4.1;
    // Snap shut like a concertina. Hold for a beat, then unfold into takeoff.
    const crouch = smooth((t + .038) / .145) - smooth((t - .267) / .115);
    const air = (t - leap) / flight;
    const lift = arc(air);
    const stretch = wave(t - leap, 15);
    const land = wave(t - leap - flight, 23);
    const load = crouch * 1.12 + land * .46 - stretch * .33;
    const x = 779 + 22 * Math.sin(walk * .32) + this.turn * 24 * lift;
    const y = floor - 134 * lift;
    const body = -52 + 23 * load - 4 * Math.abs(Math.sin(walk)) * (1 - lift);
    const tilt = .044 * Math.sin(walk) + this.turn * (.21 * lift - .1 * crouch) + crouch*.046*Math.sin(t*58);
    return { t, x, y, body, lift, tilt, load, walk, land };
  }

  private onCrab(): Hat {
    const c = this.crab();
    const lag = 12 * bell((c.t - leap) / .19) - 29 * bell((c.t - .69) / .36);
    const impact = wave(c.t - 1.04) + (this.launches ? wave(this.age) : 0);
    return { x: c.x + c.tilt * 55, y: c.y + c.body - 68 + lag + 14 * impact + 31 * c.load,
      angle: -.09 + c.tilt + .18 * impact, size: 1, flex: c.load + impact };
  }

  get zig() {
    const bob = Math.sin(this.time * 3) * 4;
    const pop = wave(this.time - this.last.zig, 15);
    const spring = this.phase === 'return' ? wave(this.age, 16) : 0;
    const look = this.phase === 'toss' ? smooth(this.age / .32) * (1 - smooth((this.age / this.tossLength - .7) / .3)) : 0;
    const lean = -.06 - .15 * this.hint + .16 * this.peek + .1 * pop;
    const x = zigX + 90 * lean - 18 * look;
    const y = 497 + bob + 42 * this.recoil + 33 * this.puff - 30 * spring - 25 * pop;
    return { x, y, lean, look, spring, pop };
  }

  private onZig(): Hat {
    const z = this.zig;
    return { x: z.x, y: z.y + 24 - 87 * this.peek - 31 * this.flickLift,
      angle: z.lean - .12 * this.peek + .17 * this.recoil - this.flickSide * this.flickLift * .37,
      size: 1.55, flex: this.recoil * 1.55 + .55 * this.puff };
  }

  get hat(): Hat {
    if (this.phase === 'ready') return this.onCrab();
    if (this.phase === 'caught') return this.onZig();
    const out = this.phase === 'toss';
    const a = this.takeoff, b = out ? this.onZig() : this.onCrab();
    const u = clamp(this.age / (out ? this.tossLength : .82));
    const height = out ? 202 + (this.tossLength - 1) * 185 + this.wind * 43 : 142;
    const flick = this.flickLift * arc(u);
    return {
      x: mix(a.x, b.x, smooth(u)) + (out ? -58 + this.wind * 32 : 18) * arc(u),
      y: mix(a.y, b.y, u) - height * arc(u) - 96 * flick,
      angle: mix(a.angle, b.angle, u) - this.flickSide * flick * .92 + (out ? this.turn * Math.PI * 2 * smooth(u) : .54 * bell(u)),
      size: mix(a.size, b.size, u) + (out ? .21 : -.12) * bell(u),
      flex: mix(a.flex, b.flex, u) + .65 * Math.sin(u * 4 * Math.PI) + .6 * flick,
    };
  }
}
