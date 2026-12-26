import { type Kit, Moment, type Side } from './core';

/**
 * A later visit, somewhere new. It starts to rain. Dot has one big leaf to stand under. Nib has not,
 * and either minds very much or is having a lovely time. Nothing says which game this belongs to,
 * nobody names a lesson, and what helped last time (a drum, a cushion) is nowhere to be seen.
 *   Dot's side: make room under the leaf, or come out and splash.
 *   Nib's side: in duo that child decides, by running for the leaf or jumping in the puddle.
 */
export type Mind = 'cold' | 'splash';
const MINDS: Mind[] = ['cold', 'splash', 'splash', 'cold'];

export class Rain extends Moment {
  mind: Mind;
  /** what Dot is trying */
  tries?: Mind;
  misses = 0;
  ending = '';
  private chosen = false;
  private gave = false;
  constructor(kit: Kit) {
    super(kit);
    this.mind = MINDS[kit.visit % 4];
    this.enter('pause');
    kit.sound('drip');
  }
  protected sideOf(id: string): Side { return id === 'nib' || id === 'puddle' ? 1 : 0; }

  protected touched(id: string, side: Side, since: number) {
    if (this.phase === 'jam') {
      if (since < 0.1) return;
      this.hop[side] = this.time;
      this.lit++;
      this.kit.sound(this.mind === 'splash' ? 'splash' : side ? 'tik' : 'drip', this.lit);
      return;
    }
    if (this.phase !== 'pause') return this.kit.sound('hello');
    if (side) {
      const mind: Mind = id === 'nib' ? 'cold' : 'splash';
      this.hop[1] = this.time;
      if (this.duo && mind !== this.mind) {
        this.mind = mind;
        this.chosen = true;
        this.kit.sound(mind === 'splash' ? 'splash' : 'hello');
        this.kit.say([`rain.${mind}`], true);
        return;
      }
      // the same again, or a child alone finding out: Nib shows how it feels
      this.kit.sound(id === 'puddle' && this.mind === 'splash' ? 'splash' : 'hello');
      if (since > 2.5 && !this.talking) this.kit.say([`rain.${this.mind}`], true);
      return;
    }
    this.go(id === 'dot' ? 'cold' : 'splash', true);
  }
  private go(what: Mind, child: boolean) {
    this.tries = what;
    this.gave = child;
    this.kit.sound(what === 'cold' ? 'give' : 'leap');
    this.enter('try');
  }
  protected tick(dt: number) {
    switch (this.phase) {
      case 'pause':
        for (const at of [1.4, 3.1]) if (this.crossed(at, dt)) this.kit.sound(this.mind === 'splash' ? 'splash' : 'drip');
        if (this.help === 0) { if (this.misses ? this.stuck(3, 2, 5) : this.stuck(6, 2.5, 9)) { this.help = 1; this.kit.say([`rain.${this.mind}`]); } }
        else if (this.misses ? this.stuck(6.5, 2.5, 9) : this.stuck(11, 3, 15)) { this.helped = true; this.go(this.mind, false); }
        break;
      case 'try':
        if (this.crossed(0.75, dt)) this.kit.sound(this.tries === 'splash' ? 'splash' : 'drip');
        if (this.age > 1.15) {
          if (this.tries === this.mind) {
            this.ending = this.gave ? (this.misses ? 'tried' : this.chosen ? 'answered' : 'right') : 'shown';
            this.kit.sound('open');
            this.enter('jam');
          } else {
            this.misses++;
            this.kit.sound('miss');
            this.kit.say([`rain.no.${this.mind}`]);
            this.enter('miss');
          }
        }
        break;
      case 'miss':
        if (this.ready(1.8)) {
          this.tries = undefined;
          if (this.misses > 1) { this.helped = true; this.go(this.mind, false); }
          else this.enter('pause');
        }
        break;
      case 'jam':
        for (const s of [0, 1] as const) if (this.time - Math.max(this.hop[s], this.last[s]) > 0.9 + 0.35 * s) {
          this.hop[s] = this.time;
          this.kit.sound(this.mind === 'splash' ? 'splash' : 'drip');
        }
        if (this.age > 5) { this.enter('sun'); this.kit.sound('light', 2); }
        break;
      case 'sun':
        if (this.crossed(0.7, dt)) this.kit.sound('leap');
        if (this.crossed(1.25, dt)) this.kit.sound('pomf');
    }
  }
  get finished() { return this.phase === 'sun' && this.age > 2.4 && this.time - Math.max(...this.last) > 0.8; }
  facts() { return { mind: this.mind, tries: this.tries ?? '', misses: this.misses, helped: this.helped, ending: this.ending }; }
}
