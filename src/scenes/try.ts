import { backdrop, emoji } from '../art/emoji';
import { h, svg } from '../core/dom';
import { glide } from '../core/input';
import { go, type Ctx } from '../core/scene';
import { sfx } from '../core/sfx';
import { notePlay, other, session } from '../core/store';
import { banners, centreOf, hearts, homeButton, makeChimp, missionCard, moveTo, sayCue, sparkles, tapItem, villager } from '../ui/parts';
import { type Actor, cheerers, chooseStep, forOne, hugStep, pickStep, stopStep } from '../ui/routine';

const SIZE = 170; // a chimp at the pond
const BANK_Y = 742; // where feet go on the near bank
const BANK_X = 250; // the left chimp's place on the bank (the right one mirrors it)
/**
 * The three leaves on the left side of the pond, from the bank to the island (the right side
 * mirrors them). They zigzag, so the chimp standing on one never hides the next.
 */
const LEAVES: [number, number][] = [[95, 585], [245, 505], [390, 450]];
/** Where the left chimp stands on the island. */
const ISLAND: [number, number] = [496, 408];
const FROG: [number, number] = [640, 400];
const mirror = ([x, y]: [number, number]): [number, number] => [1280 - x, y];
const CHEERS = ['You can do it!', 'Go on!', "I'm here!"];

/** A floating leaf with a notch, drawn flat as if seen from a little above. */
const leafArt = () => {
  const at = (deg: number) => `${(75 + 68 * Math.cos((deg * Math.PI) / 180)).toFixed(1)} ${(45 + 32 * Math.sin((deg * Math.PI) / 180)).toFixed(1)}`;
  const pad = (dy: number, fill: string) => `<path transform="translate(0 ${dy})" d="M75 45 L${at(-52)} A68 32 0 1 0 ${at(-24)} Z" fill="${fill}"/>`;
  return svg(`<svg viewBox="0 0 150 90" width="150" height="90" aria-hidden="true">
    ${pad(7, '#2f8f5b')}${pad(0, '#5cc27d')}
    <g stroke="#3fa868" stroke-width="3" stroke-linecap="round" fill="none"><path d="M75 45 L22 34"/><path d="M75 45 L30 64"/><path d="M75 45 L84 72"/><path d="M75 45 L126 58"/><path d="M75 45 L70 18"/></g>
  </svg>`);
};

interface Leaf { el: HTMLDivElement; x: number; y: number }

/**
 * Habit 7, trying new things. The frog asks the chimp over to his island, and the chimp has never
 * hopped across a pond. Stop, hug, choose a little try; a friend comes too; a wobble is how we
 * learn; then a tiny bite of a new fruit, where "not for me" is as good an answer as "yum".
 */
export async function tryScene(ctx: Ctx) {
  const players = session.players;
  const duo = players.length === 2;
  ctx.root.append(backdrop('pond'));
  banners(ctx, players);
  homeButton(ctx);

  const frog = villager(ctx, 'frog', FROG[0], FROG[1], 150);
  frog.cheer(); // he is happy on his island from the start
  frog.el.style.zIndex = '3';

  const leftP = players[0];
  const rightP = duo ? players[1] : other(players[0]);
  const L: Actor = { p: leftP, chimp: makeChimp(ctx, leftP, BANK_X, BANK_Y, SIZE), ux: duo ? 320 : 430, human: true };
  const R: Actor = { p: rightP, chimp: makeChimp(ctx, rightP, 1280 - BANK_X, BANK_Y, SIZE, true), ux: duo ? 960 : 430, human: duo };
  const actors = [L, R];
  actors.forEach((a) => (a.chimp.el.style.zIndex = '9'));
  // whose chimp is worried swaps each time they play, so neither child is always the one who needs the hug
  const lead = duo && (leftP.plays.try ?? 0) % 2 === 1 ? R : L;
  const friend = lead === L ? R : L;

  /* ---------- the leaves ---------- */
  const makeLeaf = ([x, y]: [number, number], id: string, n: number): Leaf => {
    const el = h('div', { class: 'abs leaf tappable pop-in', 'data-test': id }, leafArt());
    Object.assign(el.style, { left: `${x - 75}px`, top: `${y - 75}px`, animationDelay: `${n * 0.12}s` });
    ctx.root.append(el);
    return { el, x, y };
  };
  const leaves = new Map<Actor, Leaf[]>([
    [L, LEAVES.map((at, i) => makeLeaf(at, `leaf-${L.p.id}-${i}`, i))],
    [R, LEAVES.map((at, i) => makeLeaf(mirror(at), `leaf-${R.p.id}-${i}`, i))],
  ]);
  leaves.get(R)!.forEach((l) => l.el.classList.add('right'));
  const leafOf = (a: Actor, i: number) => leaves.get(a)![i];
  const ripple = (x: number, y: number) => {
    const r = h('div', { class: 'ripple' });
    Object.assign(r.style, { left: `${x - 70}px`, top: `${y - 26}px` });
    ctx.root.append(r);
    setTimeout(() => r.remove(), 1000);
  };

  /* ---------- hopping ---------- */
  const jumpTo = async (a: Actor, x: number, footY: number) => {
    a.chimp.act('jump', 520);
    await glide(a.chimp.el, x - SIZE / 2, footY - a.chimp.el.offsetHeight, 480, 'ease-in-out');
  };
  const wobbled = new Set<Actor>();
  /** The leaf that tips the first time: the friend's second, the worried chimp's third. */
  const tips = (a: Actor, i: number) => !wobbled.has(a) && i === (a === lead ? 2 : 1);
  const hop = async (a: Actor, i: number) => {
    const leaf = leafOf(a, i);
    const wasIn = a.chimp.el.classList.contains('in-water');
    a.chimp.el.classList.remove('in-water');
    leaf.el.classList.remove('tip');
    if (!wasIn) a.chimp.setMood('happy');
    await jumpTo(a, leaf.x, leaf.y + 12);
    sfx.plop();
    ripple(leaf.x, leaf.y);
    if (!tips(a, i)) {
      if (wasIn) a.chimp.setMood('joy');
      return;
    }
    // A wobble: the leaf tips and the chimp sits down in the shallow water. It is small, it is
    // the same for everybody, nothing is lost, and the chimp laughs straight away.
    wobbled.add(a);
    leaf.el.classList.add('tip');
    a.chimp.setMood('oops');
    await ctx.wait(260);
    const out = a === L ? -1 : 1;
    await glide(a.chimp.el, leaf.x + out * 95 - SIZE / 2, leaf.y + 75 - a.chimp.el.offsetHeight, 300, 'ease-in');
    a.chimp.el.classList.add('in-water');
    sfx.splash();
    const drops = emoji('splash', 70, 'abs cloud');
    Object.assign(drops.style, { left: `${leaf.x + out * 95 - 35}px`, top: `${leaf.y - 60}px`, zIndex: '10' });
    ctx.root.append(drops);
    setTimeout(() => drops.remove(), 1000);
    ripple(leaf.x + out * 95, leaf.y + 24);
    await ctx.wait(450);
    a.chimp.setMood('joy');
    sfx.giggle();
    await ctx.wait(500);
  };

  /* ---------- cheering: the job of the child whose chimp is not the worried one ---------- */
  const crowd = cheerers(ctx, actors, CHEERS);

  /**
   * Everybody in `who` hops onto leaf `i`. A child taps the leaf; a chimp with no child follows
   * a moment after the other chimp sets off (or by itself, if it is hopping alone).
   */
  const round = async (i: number, who: Actor[], quiet: boolean) => {
    const humans = who.filter((a) => a.human);
    // a chimp sitting in the water half hides its leaf, so a tap on the chimp counts as well
    const taps = new Map(
      humans.map((a) => [
        a,
        Promise.race([ctx.tap(leafOf(a, i).el), ...(a.chimp.el.classList.contains('in-water') ? [ctx.tap(a.chimp.el)] : [])]).then(() => ctx.poke()),
      ]),
    );
    const first = humans.length ? taps.get(humans[0])! : null;
    const all = Promise.all(
      who.map(async (a) => {
        if (a.human) await taps.get(a);
        else {
          if (first) await first;
          await ctx.wait(first ? 420 : 650);
        }
        leafOf(a, i).el.classList.remove('nudge');
        leafOf(a, i).el.classList.add('settled');
        await hop(a, i);
        leafOf(a, i).el.classList.remove('settled');
      }),
    );
    if (humans.length) await ctx.prompt('t.hop', humans.map((a) => leafOf(a, i).el), all, undefined, quiet);
    else await all;
  };

  /* ---------- the story ---------- */
  sfx.chime();
  await ctx.say('t.frog', frog);
  // the chimp has never done this, and it is sure it cannot
  lead.chimp.setMood('scared');
  sfx.uhoh();
  await ctx.say('t.scared', lead.chimp);
  // The other child encourages, from now until the choice is made. It is an invitation:
  // nothing waits for it. A friend with no child behind it calls out by itself.
  crowd.start([friend], lead);
  if (friend.human) {
    friend.chimp.el.classList.add('nudge');
    await forOne(ctx, friend, () => ctx.say('sh.cheer'));
  } else crowd.cheer(friend);

  await stopStep(ctx, [lead]);
  await hugStep(ctx, [lead]);
  if (!friend.human) crowd.cheer(friend);
  await ctx.say('t.feel');

  await chooseStep(ctx, lead, [
    {
      id: 'stay', pic: 'hide', line: 't.c.stay',
      bad: async () => {
        // deliberately dull: nothing moves. The chimp only watches, and never finds out.
        lead.chimp.setMood('sad');
        await ctx.say('t.stay.result');
        await ctx.say('t.stay.result2');
        lead.chimp.setMood('oops');
      },
    },
    { id: 'try', pic: 'footprints', line: 't.c.try' },
  ]);

  // the child hears the words first, then has time to say them
  lead.chimp.setMood('calm');
  await ctx.say('t.try', lead.chimp);
  await forOne(ctx, lead, async () => {
    const done = sayCue(ctx, lead.p, lead.chimp.el, "I'll try!");
    await ctx.say('t.say');
    await ctx.wait(3000);
    done();
  });
  crowd.stop();
  friend.chimp.el.classList.remove('nudge');
  lead.chimp.setMood('happy');
  // new things are easier in company
  friend.chimp.setMood('joy');
  friend.chimp.act('jump', 600);
  await ctx.say('t.with', friend.chimp);
  friend.chimp.setMood('happy');

  // ----- across the pond: both hop, and both wobble once -----
  let told = false;
  for (let i = 0; i < 3; i++) {
    await round(i, actors, i > 0);
    for (const a of actors.filter((x) => x.chimp.el.classList.contains('in-water'))) {
      if (!told) {
        told = true;
        await ctx.say('t.oops');
      }
      await ctx.say('t.again', a.chimp);
      // the same leaf holds the second time; whoever is waiting can cheer
      const waiting = actors.filter((x) => x !== a && x.human);
      crowd.start(waiting, a);
      await forOne(ctx, a, () => round(i, [a], true));
      crowd.stop();
    }
  }
  await ctx.wait(250);
  await Promise.all(actors.map((a) => jumpTo(a, ...(a === L ? ISLAND : mirror(ISLAND)))));
  actors.forEach((a) => a.chimp.setMood('joy'));
  sfx.yay();
  hearts(ctx.root, 640, 300, 6);
  await ctx.say('t.made', frog);
  actors.forEach((a) => a.chimp.setMood('happy'));

  // ----- a new food: a tiny bite, and it is fine not to like it -----
  await ctx.say('t.fruit', frog);
  // each chimp's fruit is served on the leaf nearest to it, on its own side
  const fruits = new Map(
    actors.map((a) => {
      const leaf = leafOf(a, 2);
      const f = tapItem('kiwi', 92, leaf.x, leaf.y - 14, `fruit-${a.p.id}`);
      f.style.zIndex = '10';
      ctx.root.append(f);
      return [a, f] as const;
    }),
  );
  sfx.pop();
  lead.chimp.setMood('oops');
  await ctx.say('t.yuck', lead.chimp);
  lead.chimp.setMood('happy');
  const bite = async (a: Actor) => {
    const f = fruits.get(a)!;
    f.classList.remove('nudge', 'pop-in');
    f.classList.add('settled');
    const home = centreOf(f);
    const c = centreOf(a.chimp.el);
    sfx.pop();
    await moveTo(f, c.x, c.y - 8, 380);
    sfx.munch();
    a.chimp.act('nod', 500);
    await ctx.wait(420);
    f.style.transform = 'scale(.8)'; // a tiny bite: most of it is still there
    await moveTo(f, home.x, home.y, 380);
  };
  const bites = Promise.all(
    actors.map(async (a) => {
      if (a.human) await ctx.tap(fruits.get(a)!);
      else await ctx.wait(900);
      await bite(a);
    }),
  );
  await ctx.prompt('t.bite', actors.filter((a) => a.human).map((a) => fruits.get(a)!), bites);

  // both answers are right: the try is what counts, not liking it
  const picks = await pickStep(
    ctx,
    actors,
    [
      { id: 'yum', pic: 'yum', line: 't.yum' },
      { id: 'notforme', pic: 'yuck', line: 't.notforme' },
    ],
    't.ask',
    530,
  );
  actors.filter((a) => a.human).forEach((a, i) => {
    a.chimp.setMood(picks[i] === 'yum' ? 'joy' : 'calm');
    a.chimp.act('nod', 500);
  });
  await ctx.say('t.know');
  fruits.forEach((f) => f.remove());

  actors.forEach((a) => a.chimp.setMood('happy'));
  lead.chimp.setMood('proud');
  sparkles(ctx.root, 640, 330, 8);
  sfx.sparkle();
  await ctx.say('t.proud', lead.chimp);
  await ctx.say('t.done');
  players.forEach((p) => notePlay(p, 'try'));
  await missionCard(ctx, 'mission.try', [
    { pic: 'hand', word: 'Stop', say: 'ms.stop' },
    { pic: 'footprints', word: 'Little try', say: 'ms.try.2' },
    { pic: 'thumb', word: 'Try again', say: 'ms.try.3' },
  ]);
  go('disco');
}
