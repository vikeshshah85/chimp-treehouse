/**
 * What every trial ending shares, with no drawing in it. Seconds throughout.
 *
 * Three promises are kept here rather than in each scene:
 *  - Help waits for a real look round first, and for busy fingers to pause. But every hint has a
 *    latest moment as well, counted from the last thing that moved the story on, so tapping one spot
 *    over and over never holds help back for long.
 *  - A line is only cut short by a child doing something. The game waits for its own voice.
 *  - Every wait has a ceiling, so an ending always ends.
 */
export type Side = 0 | 1; // 0 host, 1 guest
export type Sound = 'soft' | 'boom' | 'tik' | 'knee' | 'stop' | 'hello' | 'tuck' | 'pick' | 'give' | 'miss' | 'pomf' | 'hop' | 'leap'
  | 'light' | 'roll' | 'sigh' | 'drip' | 'splash' | 'open';
export interface Kit {
  duo: boolean;
  visit: number;
  sound: (s: Sound, n?: number) => void;
  /** `now`: a child did this, so it may cut in. Otherwise it waits for the line being spoken. */
  say: (lines: string[], now?: boolean) => void;
}
export const LONG_AGO = -20;
const FINALE = ['beats', 'echo', 'land', 'rest'];
/** Beats that count towards the rhythm: from one child alone, or from each of two. */
const BEATS = 4;
/** With two children, how long the drum waits for the one who has not joined in yet. */
const INVITE = 4;
/** The echo is never longer than this, however many beats there are. */
const ECHO = 2.2;

export abstract class Moment {
  time = 0;
  age = 0;
  phase = '';
  /** the line being spoken (or about to be), kept up to date by the scene */
  talking = '';
  tapped: Record<string, number> = {};
  hit = LONG_AGO;
  force = 0;
  tik = LONG_AGO;
  stopped = LONG_AGO;
  hop: [number, number] = [LONG_AGO, LONG_AGO];
  lit = 0;
  notes: { at: number; from: Side; n: number }[] = [];
  rhythm: { at: number; side: Side }[] = [];
  /** how far help has gone in this phase, and whether a friend had to do it */
  help = 0;
  helped = false;
  protected last: [number, number] = [0, 0];
  protected replies: { at: number; side: Side }[] = [];
  protected tune = 0;

  constructor(protected kit: Kit) {}
  get duo() { return this.kit.duo; }
  get visit() { return this.kit.visit; }
  since(id: string) { return this.time - (this.tapped[id] ?? LONG_AGO); }

  /** Which child's half a thing belongs to. */
  protected abstract sideOf(id: string): Side;
  protected abstract touched(id: string, side: Side, since: number): void;
  protected abstract tick(dt: number): void;
  /** A finger drew this thing towards the other side. By default that is the same as a tap. */
  slide(_id: string) {}

  tap(id: string) {
    const since = this.since(id);
    this.tapped[id] = this.time;
    const side: Side = id === 'left' ? 0 : id === 'right' ? 1 : this.sideOf(id);
    this.last[side] = this.time;
    if (!this.duo) this.last = [this.time, this.time];
    if (id === 'left' || id === 'right') this.beatHome(side, since);
    else this.touched(id, side, since);
  }
  touch() { this.last = [this.time, this.time]; }

  protected enter(phase: string) {
    this.phase = phase;
    this.age = 0;
    this.help = 0;
  }
  protected crossed(at: number, dt: number) { return this.age >= at && this.age - dt < at; }
  protected get said() { return !this.talking; }
  /** The time has come, and nobody is in the middle of a sentence (or they have gone on too long). */
  protected ready(at: number, patience = 2.2) { return this.age >= at && (this.said || this.age >= at + patience); }
  /** Time to help: `at` seconds in, once every finger has been still for `still`. Never later than `by`. */
  protected stuck(at: number, still: number, by: number) {
    return this.age >= by || (this.ready(at) && this.time - Math.max(...this.last) >= still);
  }

  /** One note from one side: the host drums, the guest tinkles. */
  protected sing(side: Side, strong = false) {
    this.hop[side] = this.time;
    if (side) {
      this.tik = this.time;
      this.kit.sound('tik', this.tune++);
    } else {
      this.hit = this.time;
      this.force = strong ? 1 : 0.6;
      this.kit.sound(strong ? 'boom' : 'soft');
    }
  }
  /** Playing together: every touch is a note that crosses over and lights a lamp, and the friend answers it. */
  protected jam(side: Side, since: number) {
    if (since < 0.09) return;
    this.sing(side);
    this.lit++;
    this.notes.push({ at: this.time, from: side, n: this.lit });
    this.kit.sound('light', this.lit);
    this.replies = [{ at: this.time + 0.3, side: side ? 0 : 1 }];
  }
  protected keepPlaying() {
    if (this.time - Math.max(this.hit, this.last[0]) > 0.95) this.sing(0);
    if (this.time - Math.max(this.tik, this.last[1]) > 1.25) this.sing(1);
  }

  step(dt: number) {
    this.time += dt;
    this.age += dt;
    while (this.replies.length && this.replies[0].at <= this.time) this.sing(this.replies.shift()!.side);
    if (this.finale) this.wayHome(dt);
    else this.tick(dt);
  }

  /* ---------- the last beats: the children's own rhythm, then the jump home ---------- */
  get finale() { return FINALE.includes(this.phase); }
  protected goHome() {
    this.replies.length = 0;
    this.enter('beats');
    this.kit.say(['home']);
  }
  private beatsBy(side: Side) { return this.rhythm.reduce((n, b) => n + (b.side === side ? 1 : 0), 0); }
  /** Is this side's hand still held up? With two children it stays up until that child has had a beat too. */
  invites(side: Side) { return this.phase === 'beats' && this.age > 0.9 && !(this.duo ? this.beatsBy(side) : this.rhythm.length); }
  private beatHome(side: Side, since: number) {
    if (this.phase !== 'beats') return this.kit.sound('hello');
    if (since < 0.09) return;
    // more than enough beats still make a noise. They just do not hold anybody up.
    if ((this.duo ? this.beatsBy(side) : this.rhythm.length) >= BEATS) return this.sing(side);
    this.rhythm.push({ at: this.time, side });
    this.sing(side, true);
    this.lit++;
  }
  /** Has everybody who is going to play finished? */
  private played() {
    const n = this.rhythm.length, quiet = this.time - this.rhythm[n - 1].at;
    if (!this.duo) return quiet > (n === BEATS ? 0.4 : 1.1);
    const [a, b] = [this.beatsBy(0), this.beatsBy(1)];
    return a && b ? quiet > (a + b === 2 * BEATS ? 0.4 : 1.3) : quiet > INVITE;
  }
  private wayHome(dt: number) {
    const n = this.rhythm.length;
    if (this.phase === 'beats') {
      if (!n && this.age > (this.duo ? 5 : 3.2)) {
        // nobody wants to: the friends sign off by themselves
        this.rhythm = [0, 0.32, 0.64, 0.8].map((at, i) => ({ at, side: (i % 2) as Side }));
        this.startEcho();
      } else if (n && this.played()) this.startEcho();
    } else if (this.phase === 'echo') {
      for (const b of this.rhythm) if (this.crossed(b.at, dt)) this.sing(b.side, true);
      if (this.age > this.rhythm[n - 1].at + 0.4) {
        this.enter('land');
        this.kit.sound('leap');
      }
    } else if (this.phase === 'land') {
      if (this.crossed(0.98, dt)) this.kit.sound('pomf');
      if (this.crossed(1.13, dt)) this.kit.sound('hop'); // the aerial, a beat late
      if (this.age > 1.45) this.enter('rest');
    }
  }
  private startEcho() {
    // Everybody's beats, in the order they came. A long wait for the second child is not played back.
    const gaps = this.rhythm.map((b, i, all) => (i ? Math.max(0.17, Math.min(0.42, b.at - all[i - 1].at)) : 0));
    const squeeze = Math.min(1, ECHO / gaps.reduce((sum, g) => sum + g, 0.001));
    let at = 0.2;
    this.rhythm = this.rhythm.map((b, i) => ({ at: (at += gaps[i] * squeeze), side: b.side }));
    this.enter('echo');
  }
  /** Home only once every finger has been still for a moment, so no tap can fall through to a game. */
  get finished() { return this.phase === 'rest' && this.age > 0.8 && this.time - Math.max(...this.last) > 0.8; }
  /** for the tests */
  facts(): Record<string, unknown> { return {}; }
}
