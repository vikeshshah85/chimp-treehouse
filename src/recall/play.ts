import { type Kit, LONG_AGO, Moment, type Side } from './core';

/**
 * The Little Show. Zig (the host) has one drum. Nib (the guest) hangs back and wants something: to
 * play, or just to watch. The wish is there to be seen in Nib's body all along, and there is one
 * thing to put right in each visit. Next visit Nib may want something else.
 *   A  Zig stops with the stick in the air. The children supply the missing move.
 *   B  Zig sets off with a plan. The children can stop it, change it, or let a good one stand.
 */
export type Variant = 'A' | 'B';
export type Wish = 'play' | 'watch';
export const opposite = (w: Wish): Wish => (w === 'play' ? 'watch' : 'play');

// Neither the wish nor whether the plan is a good one can be guessed from the side or the last visit.
const WISHES: Wish[] = ['play', 'watch', 'watch', 'play'];
const MUDDLED = [true, false, false, true, false, true, true, false];
/** Whatever has been tried, Nib is not left waiting longer than this. */
const PATIENCE = 40;
/** Once both thoughts have been said aloud, the guest's child has this long to choose. */
const THINK = 4;
/** And if a voice gets stuck, the thoughts still do not stay for ever. */
const THINK_MOST = 20;

export class Play extends Moment {
  wish: Wish;
  /** B: what Zig has decided for Nib */
  plan?: Wish;
  /** what Zig is holding out, and what Nib has been given */
  held?: Wish;
  has?: Wish;
  /** duo: the two thoughts are showing, for the guest's child to choose between */
  open = false;
  openAt = LONG_AGO;
  /** when the thoughts were last read out, and when that reading ended */
  private readAt = LONG_AGO;
  private heardAt?: number;
  /** both choices have been read out with time to think, and left alone: the game does not read them again by itself */
  private letBe = false;
  order: [Wish, Wish] = ['play', 'watch'];
  picked = false;
  misses = 0;
  /** last time a bang sent Nib indoors */
  tuck = LONG_AGO;
  ending = '';
  private heat = 0;
  private reopened = false;
  /** what the children themselves did, so nothing is said that did not happen */
  private asked = false;
  private told = false;
  private gave = false;
  private stood = false;

  constructor(readonly variant: Variant, kit: Kit) {
    super(kit);
    const v = kit.visit;
    this.wish = WISHES[v % 4];
    if (variant === 'A') {
      this.enter('pause');
      kit.say(['solo']);
    } else {
      this.plan = this.held = MUDDLED[v % 8] ? opposite(this.wish) : this.wish;
      this.enter('plan');
      kit.say([`plan.${this.plan}`]);
    }
  }

  protected sideOf(id: string): Side { return id === 'nib' || id === 'play' || id === 'watch' ? 1 : 0; }

  protected touched(id: string, side: Side, since: number) {
    const { phase } = this;
    if (phase === 'jam') return this.jam(side, since);
    if (id === 'play' || id === 'watch') return this.pick(id);
    const free = phase === 'pause' || phase === 'plan' || phase === 'muddle';
    if (id === 'drum') {
      // once Nib has said so, the drum itself can be shared
      if (phase === 'answer' && this.wish === 'play') return this.offer('play', true);
      return this.softNote();
    }
    if (id === 'nib') {
      if (free) return this.askNib('nib');
      if (phase === 'ask' && !this.duo) return this.answer(true);
      if (phase === 'ask' && !this.open) return this.stepIn('nib');
      // a change of mind is easy, but the thoughts do not keep coming back for ever
      if (phase === 'answer' && this.duo && !this.reopened && this.age > 0.6) {
        this.reopened = true;
        return this.askNib('nib');
      }
      return this.kit.sound('hello');
    }
    if (id === 'zig') {
      if (free) return this.askNib('zig');
      if (phase === 'ask' && this.duo && !this.open) return this.stepIn('zig');
      // B: he is still holding his idea. If it suits Nib, off he goes with it.
      if (phase === 'answer' && this.held === this.wish) return this.offer(this.wish, true);
      return this.kit.sound('hello');
    }
    const kind: Wish = id === 'stick' ? 'play' : 'watch';
    if (free || phase === 'ask' || phase === 'answer') return this.offer(kind, true);
    this.kit.sound('hello');
  }

  /** On its own the drum only makes music. Nib answers in character, which is worth noticing. */
  private softNote() {
    this.heat++;
    this.hit = this.time;
    const shy = ['pause', 'plan', 'muddle', 'answer'].includes(this.phase);
    if (this.heat > 3.2 && shy) {
      this.force = 1;
      this.kit.sound('boom');
      if (this.time - this.tuck > 1.4) this.kit.sound('tuck');
      this.tuck = this.time;
      this.replies.length = 0;
      return;
    }
    this.force = 0.45;
    this.kit.sound('soft');
    if (shy && this.wish === 'play') this.replies = [{ at: this.time + 0.34, side: 1 }, { at: this.time + 0.52, side: 1 }];
  }

  private askNib(by: 'zig' | 'nib' | 'model') {
    const planned = this.phase === 'plan', child = by !== 'model';
    this.stopped = this.time;
    this.enter('ask');
    if (by === 'model') this.helped = true;
    else if (by === 'nib' && this.duo) this.told = true;
    else this.asked = true;
    this.kit.sound(by === 'nib' ? 'hello' : 'stop');
    // Nobody chose the first time and nobody has asked since: Zig asks, and Nib simply tells him.
    if (this.duo && !child && this.letBe) return this.kit.say(['ask']);
    if (this.duo) return this.openThoughts(by === 'nib' ? ['um'] : planned ? ['oops', 'ask'] : ['ask'], child);
    if (by === 'nib') return this.answer(true);
    this.kit.say(planned ? ['oops', 'ask'] : ['ask'], child);
  }
  /** A child joins in while Zig is asking by himself. He finishes his question, and the choice is theirs again. */
  private stepIn(by: 'zig' | 'nib') {
    if (by === 'nib') this.told = true;
    else this.asked = true;
    this.kit.sound('hello');
    this.openThoughts([], false);
  }
  private openThoughts(first: string[], now: boolean) {
    this.picked = false;
    if (!this.open) {
      this.open = true;
      this.openAt = this.time;
      this.order = Math.random() < 0.5 ? ['play', 'watch'] : ['watch', 'play'];
    }
    this.readAt = this.time;
    this.heardAt = undefined;
    this.kit.say([...first, ...this.order.map((w) => `opt.${w}`)], now);
  }
  /** Both choices have been heard, there has been time to think, and nobody has picked one. */
  private get unanswered() {
    return this.open && ((this.heardAt !== undefined && this.time - this.heardAt >= THINK) || this.time - this.readAt >= THINK_MOST);
  }
  private pick(w: Wish) {
    if (!this.open) return;
    this.wish = w;
    this.told = true;
    this.kit.sound('pick');
    if (this.phase !== 'offer') return this.answer(true);
    this.open = false;
    this.picked = true;
    this.kit.say([], true);
    this.age = 0.3; // a beat to look at what is being held out
  }
  private answer(now: boolean) {
    this.open = false;
    this.picked = true;
    this.kit.say([`wish.${this.wish}`], now);
    this.enter('answer');
  }

  private offer(kind: Wish, child: boolean) {
    this.gave = child;
    this.has = undefined;
    this.held = kind;
    this.kit.sound('give');
    this.enter('offer');
    // an offer is a question too: the other child answers it
    if (this.duo && !this.picked && !this.open) this.openThoughts([], true);
  }
  private settle() {
    if (this.held === this.wish) return this.join();
    this.misses++;
    this.kit.sound('miss');
    this.kit.say([`miss.${this.wish}`]);
    this.enter('miss');
  }
  private join() {
    this.has = this.wish;
    this.held = undefined;
    this.open = false;
    this.kit.sound('leap');
    this.kit.say([`yes.${this.wish}`]);
    this.enter('join');
  }

  /** Only what really happened. A guess is not called noticing, and a friend's help is called that. */
  private say2() {
    if (this.stood) return this.asked ? 'end.yes' : 'end.plan';
    if (!this.gave) return this.asked || this.told ? 'end.listened' : 'end.help';
    if (this.misses) return 'end.tried';
    if (this.helped) return `end.${this.wish}`;
    return this.asked ? 'end.asked' : this.told ? 'end.told' : `end.${this.wish}`;
  }

  protected tick(dt: number) {
    this.heat = Math.max(0, this.heat - dt * 1.3);
    if (this.open && this.heardAt === undefined && this.said) this.heardAt = this.time;
    if (this.time > PATIENCE && !this.open && ['pause', 'plan', 'muddle', 'ask', 'answer'].includes(this.phase)) {
      this.helped = this.picked = true;
      return this.offer(this.wish, false);
    }
    switch (this.phase) {
      case 'pause':
        // Nothing is explained while there is still something to find out. Then a question, then Zig works it out.
        if (this.help === 0) { if (this.stuck(6, 2.5, 10)) { this.help = 1; this.kit.say(['help']); } }
        else if (this.stuck(12, 3, 16)) this.askNib('model');
        break;
      case 'plan':
        // Zig has arrived and is not looking. The guest's child can still say what Nib wants.
        if (this.duo && !this.picked && !this.open && this.crossed(3.7, dt)) this.openThoughts([], false);
        if (this.open ? this.unanswered : this.ready(5.6)) {
          this.letBe = this.open && this.heardAt !== undefined;
          this.open = false;
          if (this.plan === this.wish) {
            this.stood = true;
            this.join();
          } else {
            this.has = this.plan;
            this.held = undefined;
            this.kit.sound('pomf');
            this.enter('muddle');
          }
        }
        break;
      case 'muddle':
        for (const at of [0.8, 1.15]) if (this.crossed(at, dt)) { this.hit = this.time; this.force = 0.4; this.kit.sound('soft'); }
        if (this.crossed(1.6, dt)) this.kit.say(['muddle']);
        if (this.stuck(7, 2.5, 10)) this.askNib('model');
        break;
      case 'ask':
        if (this.open ? this.unanswered : this.ready(0.8, 6)) this.answer(false); // Zig finishes asking first, even after an "Oops!"
        break;
      case 'answer': {
        // Zig's idea turned out to be right after all: Nib has it already, so there is nothing left to give.
        if (this.has === this.wish) {
          if (this.ready(1.9)) { this.stood = true; this.join(); }
          break;
        }
        // Zig has heard. In B he looks from the thing in his hand to Nib and back, and waits for you.
        const suits = this.held === this.wish;
        if (suits && this.ready(1.9)) { this.stood = true; this.offer(this.wish, false); }
        else if (!suits && this.help === 0) { if (this.stuck(4, 2, 6.5)) { this.help = 1; this.kit.say([`lab.${this.wish}`]); } }
        else if (!suits && this.stuck(7.5, 2.5, 10)) { this.helped = true; this.offer(this.wish, false); }
        break;
      }
      case 'offer':
        if (this.open) {
          if (this.unanswered) { this.open = false; this.picked = true; this.age = 0.3; }
        } else if (this.ready(0.9, 1.5)) this.settle();
        break;
      case 'miss':
        if (this.age > 0.9) this.held = undefined;
        if (this.ready(1.8)) {
          if (this.misses > 1) { this.helped = true; this.offer(this.wish, false); }
          else this.enter('answer');
        }
        break;
      case 'join':
        if (this.crossed(0.62, dt)) this.kit.sound(this.wish === 'watch' ? 'pomf' : 'hop');
        if (this.age > 1.3) { this.enter('jam'); this.last = [this.time, this.time]; }
        break;
      case 'jam':
        this.keepPlaying();
        if (this.age > 4.2) {
          this.replies.length = 0;
          this.enter('thanks');
          this.ending = this.say2();
          this.kit.say([this.ending]);
        }
        break;
      case 'thanks':
        if (this.crossed(0.75, dt)) this.kit.sound('light', 2);
        if (this.ready(2, 3)) {
          this.has = undefined;
          this.goHome();
        }
    }
  }
  facts() {
    return { wish: this.wish, plan: this.plan ?? '', held: this.held ?? '', open: this.open, picked: this.picked, misses: this.misses, helped: this.helped, ending: this.ending };
  }
}
