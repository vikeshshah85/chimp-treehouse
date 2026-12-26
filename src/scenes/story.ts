import { backdrop } from '../art/emoji';
import { Creature, type CreatureLook } from '../chars/creature';
import { h } from '../core/dom';
import { glide } from '../core/input';
import { startMusic, stopMusic } from '../core/music';
import { go, type Ctx } from '../core/scene';
import { sfx } from '../core/sfx';
import { endings, notePlay, noteTale, other, type Profile, save, session, tale } from '../core/store';
import { toEnding } from '../recall/memory';
import { FAST } from '../core/voice';
import { emoji, type EmojiName } from '../art/emoji';
import { banners, centreOf, hearts, homeButton, makeChimp, missionCard, sayCue, stand } from '../ui/parts';
import { type Actor, cheerers, forOne } from '../ui/routine';
import { moonbug, weather, type Weather } from '../ui/nature';

/** A story on the island. The folder src/stories/<id> holds one, and the island finds it by itself. */
export interface Story {
  id: string;
  order: number;
  backdrop: string;
  weather: Weather;
  music: string;
  /** its button on the island: the line that names it, one word, and a picture */
  line: string;
  label: string;
  pic: () => Element;
  cast: [CreatureLook, CreatureLook];
  /** what the creatures say on the island about each ending, next time the children visit */
  remember: Record<string, { line: string; by: 0 | 1 }>;
  /** the last card: its small line for the grown-up, and three steps */
  card: string;
  steps: { pic: EmojiName; word: string; say: string }[];
  /** Tells the story and returns the name of the ending the children chose. */
  tell: (t: Teller) => Promise<string>;
}

/** One child's side of the screen, and the creature they are looking after just now. */
export interface Side extends Actor { chimp: Creature; home: number }

export const GROUND = 738;
export const SIZE = 188;
const HOME = 205;

/**
 * Everything a story needs to be told. With two children each looks after one creature on their own
 * side; `swap` gives each of them the other one. A child playing alone looks after both in turn.
 */
export class Teller {
  duo: boolean;
  /** how many times this story has been played: whose turn it is alternates with it */
  round: number;
  /** how it ended last time, if these children have played it before */
  past?: string;
  sides: [Side, Side];
  chimps: ReturnType<typeof makeChimp>[];
  constructor(public ctx: Ctx, public story: Story) {
    const players = session.players;
    this.duo = players.length === 2;
    this.round = players[0].plays[story.id] ?? 0;
    this.past = tale(players, story.id)?.end;
    // (a child alone looks after both creatures, but both children's chimps come along)
    const people: Profile[] = this.duo ? players : [players[0], players[0]];
    // the children's own chimps came along for the ride: they watch, and jump when tapped
    this.chimps = [players[0], this.duo ? players[1] : other(players[0])].map((p, i) => {
      const c = makeChimp(ctx, p, i ? 1222 : 58, 628, 104, i === 1);
      c.el.style.zIndex = '1';
      ctx.on(c.el, () => { sfx.boing(); c.act('jump', 600); });
      return c;
    });
    // who starts with which creature changes from one play to the next
    const cast = this.round % 2 ? [story.cast[1], story.cast[0]] : story.cast;
    this.sides = cast.map((look, i) => {
      const c = new Creature(look, SIZE);
      const home = i ? 1280 - HOME : HOME;
      stand(c.el, home, GROUND);
      c.el.style.zIndex = '7';
      c.flip(i === 1);
      ctx.root.append(c.el);
      ctx.onEnd(() => c.destroy());
      // a creature always answers a tap, even while the other one has something to say
      ctx.on(c.el, () => {
        if (c.el.matches('.nudge, .frozen, .riding') || ctx.root.querySelector('.hug-ring')) return;
        sfx.pop();
        c.act('nod', 500);
      });
      return { p: this.named(people[i], c), chimp: c, ux: this.duo ? (i ? 960 : 320) : 640, human: this.duo || i === 0, home };
    }) as [Side, Side];
  }
  /** Whoever chooses is called by the name of the creature they are looking after. */
  private named = (p: Profile, c: Creature): Profile => ({ ...p, chimp: { ...p.chimp, name: c.kind.name } });
  not = (s: Side) => (s === this.sides[0] ? this.sides[1] : this.sides[0]);
  who = (id: string) => this.sides.find((s) => s.chimp.kind.id === id)!;
  /** A line in a creature's own voice. */
  says = (s: Side, line: string) => this.ctx.say(line, s.chimp);
  /** A line that either creature can say: `line.zig` or `line.dot`. */
  saysOwn = (s: Side, line: string) => this.ctx.say(`${line}.${s.chimp.kind.id}`, s.chimp);
  walk = (s: Side, cx: number, ms = 800) => glide(s.chimp.el, cx - SIZE / 2, GROUND - s.chimp.el.offsetHeight, ms, 'ease-in-out');
  mood = (m: Parameters<Creature['setMood']>[0]) => this.sides.forEach((s) => { s.chimp.setMood(m); s.chimp.setAura(0); });

  /** One child, playing alone, now looks after this creature. (With two children this changes nothing.) */
  lookAfter(s: Side) {
    if (this.duo) return;
    this.sides.forEach((o) => (o.human = o === s));
  }

  /** The creature has something to say. Tap the ear over its head to hear it. */
  async listen(s: Side, line: string) {
    const { ctx } = this;
    const c = centreOf(s.chimp.el);
    const ear = h('button', { class: 'ear tappable pop-in', 'data-test': 'ear' }, emoji('ear', 82));
    Object.assign(ear.style, { left: `${c.x - 70}px`, top: `${s.chimp.el.offsetTop - 152}px` });
    ctx.root.append(ear);
    const heard = Promise.race([ctx.tap(ear), ctx.tap(s.chimp.el)]);
    await forOne(ctx, s, () => ctx.prompt(`${line.replace('feel', 'care')}.${s.chimp.kind.id}`, [ear], heard));
    sfx.pop();
    ear.classList.add('settled', 'heard');
    await this.saysOwn(s, line);
    await ctx.wait(350);
    ear.remove();
  }

  /** The two creatures cross over (and bump into each other on the way), so each child gets the other one. */
  async swap() {
    const [a, b] = this.sides;
    const { ctx } = this;
    a.chimp.setMood('happy');
    b.chimp.setMood('happy');
    await Promise.all([this.walk(a, 560, 900), this.walk(b, 720, 900)]);
    sfx.boing();
    a.chimp.act('shake', 500);
    b.chimp.act('shake', 500);
    await ctx.wait(600);
    sfx.giggle();
    [a.chimp, b.chimp] = [b.chimp, a.chimp];
    a.p = this.named(a.p, a.chimp);
    b.p = this.named(b.p, b.chimp);
    await Promise.all([this.walk(a, a.home, 900), this.walk(b, b.home, 900)]);
    a.chimp.flip(false);
    b.chimp.flip(true);
  }

  /** "Now you say it": the creature has just said the words. Then about three seconds, and never a gate. */
  async invite(s: Side, line: string, words: string) {
    const { ctx } = this;
    if (!s.human) return;
    await forOne(ctx, s, async () => {
      const done = sayCue(ctx, s.p, s.chimp.el, words);
      await ctx.say(line);
      await ctx.wait(3000);
      done();
    });
  }

  /** Whoever is waiting can tap their creature to cheer the other one on. */
  cheering(waiting: Side, on: Side, words = ['Hooray!', 'Go, go!', 'Yippee!']) {
    const c = cheerers(this.ctx, this.sides, words);
    c.start([waiting], on);
    if (waiting.human) waiting.chimp.el.classList.add('nudge');
    return { ...c, stop: () => { c.stop(); waiting.chimp.el.classList.remove('nudge'); } };
  }

  love(s: Side, n = 4) {
    const c = centreOf(s.chimp.el);
    sfx.heart();
    hearts(this.ctx.root, c.x, c.y - 70, n);
  }
}

/** Plays one of the stories: sets the scene, tells it, remembers how it ended, and shows the last card. */
export function storyScene(story: Story) {
  return async (ctx: Ctx) => {
    if (!session.active) return go('start');
    ctx.root.append(backdrop(story.backdrop));
    weather(ctx, story.weather);
    moonbug(ctx);
    banners(ctx, session.players);
    homeButton(ctx);
    if (save.settings.music && !FAST) startMusic(story.music);
    ctx.onEnd(stopMusic);
    const t = new Teller(ctx, story);
    const end = await story.tell(t);
    session.players.forEach((p) => { notePlay(p, story.id); noteTale(p, story.id, end); });
    // The children get the last move, and nothing is explained first. The play is already counted.
    if (endings && story.id === 'show') return toEnding('show');
    await missionCard(ctx, story.card, story.steps);
    go('disco');
  };
}
