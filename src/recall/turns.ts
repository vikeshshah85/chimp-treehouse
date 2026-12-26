import { type Kit, Moment, type Side } from './core';
import type { Variant } from './play';

/**
 * Share. One drum on a pushcart, two friends. Playing more is always possible and always works; what
 * the drum cannot do is get to the other side by itself. Each side has a turn to play, a turn to
 * wait and a turn to pass it on, so whatever a child notices as the drummer they meet again as the
 * one who is waiting.
 *   A  Zig's turn is over and he hovers, stick in hand, looking about. The children do the rest.
 *   B  Zig has a plan: another go for himself, or (on some visits) straight over to Nib.
 */
// The sides swap on every visit: over eight, a fair plan and a muddled one come up twice each on either side.
const MUDDLED = [true, false, false, true, false, true, true, false];
const PATIENCE = 40;

export class Turns extends Moment {
  /** B: is this visit's plan a fair one? */
  readonly fair: boolean;
  /** where the cart is: with the host, with the guest, or in the middle */
  at: 'host' | 'guest' | 'middle' = 'host';
  /** extra goes Zig has had while somebody waited */
  extra = 0;
  asked = false;
  ending = '';
  private gave = false;
  private back = false;

  constructor(readonly variant: Variant, kit: Kit) {
    super(kit);
    this.fair = !MUDDLED[kit.visit % 8];
    this.enter('first');
    kit.say(['sh.first']);
  }
  protected sideOf(id: string): Side {
    if (id === 'zig') return 0;
    if (id === 'nib') return 1;
    return this.at === 'guest' ? 1 : 0;
  }
  slide(id: string) {
    const over = !id.endsWith('-back');
    if (over && ['pause', 'plan', 'hog', 'ask'].includes(this.phase)) this.give(true);
    else if (!over && this.phase === 'back') this.giveBack(true);
  }

  protected touched(id: string, side: Side, since: number) {
    switch (this.phase) {
      case 'first':
        return this.jam(side, since);
      case 'pause': case 'plan': case 'hog':
        if (id === 'nib') return this.speak('nib');
        if (id === 'cart') return this.give(true);
        // an idea that is already a fair one only needs a nudge
        if (this.phase === 'plan' && this.fair) return this.give(true);
        if (id === 'zig') return this.speak('zig');
        // the drum is there to be played, and nobody says no. But somebody is still waiting.
        this.extra++;
        this.hit = this.time;
        this.hop[0] = this.time;
        this.force = 0.6;
        return this.kit.sound('soft');
      case 'ask':
        return side ? this.kit.sound('hello') : this.give(true);
      case 'bounce':
        if (side) return this.bounce(since);
        if (since < 0.09) return;
        // waiting is a part to play as well: knees make a fine drum
        this.hop[0] = this.time;
        this.lit++;
        this.notes.push({ at: this.time, from: 0, n: this.lit });
        return this.kit.sound('knee');
      case 'back':
        if (id === 'nib') return this.bounce(since);
        if (id === 'zig') return this.wonder(true);
        return this.giveBack(true);
      default:
        this.kit.sound('hello');
    }
  }
  private bounce(since: number) {
    if (since < 0.12) return;
    this.spring();
    this.lit++;
    this.notes.push({ at: this.time, from: 1, n: this.lit });
    this.kit.sound('light', this.lit);
  }
  private spring() {
    this.hop[1] = this.tik = this.time;
    this.kit.sound('tik', this.tune++);
    this.kit.sound('soft');
  }

  /** Nib asks. Either side can bring it about: Zig stops and looks, or Nib speaks up. */
  private speak(by: 'zig' | 'nib' | 'model') {
    const child = by !== 'model', caught = by === 'zig' && (this.phase === 'plan' || this.phase === 'hog');
    if (child) this.asked = true;
    else this.helped = true;
    this.stopped = by === 'zig' ? this.time : this.stopped;
    this.enter('ask');
    this.kit.sound(by === 'zig' ? 'stop' : 'hello');
    this.kit.say(caught ? ['sh.oops', 'sh.please'] : ['sh.please'], child);
  }
  private give(child: boolean) {
    this.gave = child;
    this.at = 'guest';
    this.kit.sound('roll');
    this.kit.say(['sh.yours'], child);
    this.enter('roll');
  }
  private wonder(child: boolean) {
    if (this.help) return this.kit.sound('hello');
    this.help = 1;
    this.kit.say(['sh.mine'], child);
  }
  private giveBack(child: boolean) {
    this.back = child;
    this.at = 'middle';
    this.kit.sound('roll');
    this.kit.say(['sh.both'], child);
    this.enter('return');
  }

  protected tick(dt: number) {
    if (this.time > PATIENCE && ['pause', 'plan', 'hog', 'ask'].includes(this.phase)) {
      this.helped = true;
      return this.give(false);
    }
    switch (this.phase) {
      case 'first':
        if (this.time - Math.max(this.hit, this.last[0]) > 0.72 && this.age > 0.5) this.sing(0);
        if (this.age > 4) {
          this.replies.length = 0;
          this.enter(this.variant === 'A' ? 'pause' : 'plan');
          if (this.variant === 'B') this.kit.say([this.fair ? 'sh.plan.fair' : 'sh.plan.again']);
        }
        break;
      case 'pause':
        if (this.help === 0) { if (this.stuck(6, 2.5, 10)) { this.help = 1; this.kit.say(['help']); } }
        else if (this.stuck(12, 3, 16)) this.speak('model');
        break;
      case 'plan':
        if (this.ready(4.4)) {
          if (this.fair) this.give(false);
          else this.enter('hog');
        }
        break;
      case 'hog':
        // a perfectly good solo, if you are Zig
        for (const at of [0.2, 0.5, 0.8, 1.1]) if (this.crossed(at, dt)) { this.hit = this.hop[0] = this.time; this.force = 0.5; this.kit.sound('soft'); this.extra++; }
        if (this.crossed(1.3, dt)) this.kit.sound('sigh');
        if (this.crossed(1.7, dt)) this.kit.say(['muddle']);
        if (this.stuck(7, 2.5, 10)) this.speak('model');
        break;
      case 'ask':
        if (this.help === 0) { if (this.stuck(4, 2, 6.5)) { this.help = 1; this.kit.say(['sh.lab']); } }
        else if (this.stuck(7.5, 2.5, 10)) { this.helped = true; this.give(false); }
        break;
      case 'roll':
        if (this.crossed(0.92, dt)) this.kit.sound('hop');
        if (this.age > 1.35) { this.enter('bounce'); this.spring(); this.last = [this.time, this.time]; }
        break;
      case 'bounce':
        if (this.time - Math.max(this.tik, this.last[1]) > 0.85) this.spring();
        if (this.time - Math.max(this.hop[0], this.last[0]) > 1.3) { this.hop[0] = this.time; this.kit.sound('knee'); }
        if (this.age > 4) this.enter('back');
        break;
      case 'back':
        // passing it back while it is still fun is the hard part, so there is time to think of it
        if (this.help === 0 && this.ready(2.4)) this.wonder(false);
        else if (this.help === 1 && this.stuck(8, 2.5, 12)) this.giveBack(false);
        break;
      case 'return':
        if (this.ready(1.25)) {
          this.enter('thanks');
          this.ending = this.gave && this.back ? 'sh.end.both' : this.gave || this.back ? 'sh.end.one' : 'sh.end.none';
          this.kit.say([this.ending]);
        }
        break;
      case 'thanks':
        if (this.crossed(0.75, dt)) this.kit.sound('light', 2);
        if (this.ready(1.9, 3)) this.goHome();
    }
  }
  facts() {
    return { plan: this.variant === 'B' ? (this.fair ? 'fair' : 'again') : '', cart: this.at, extra: this.extra, asked: this.asked, helped: this.helped, ending: this.ending };
  }
}
