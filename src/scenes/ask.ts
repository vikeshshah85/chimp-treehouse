import { backdrop } from '../art/emoji';
import { h, svg } from '../core/dom';
import { glide } from '../core/input';
import { go, type Ctx } from '../core/scene';
import { sfx } from '../core/sfx';
import { notePlay, other, session } from '../core/store';
import { FAST } from '../core/voice';
import { banners, hearts, homeButton, makeChimp, missionCard, moveTo, owl, sayCue, sparkles, tapItem } from '../ui/parts';
import { type Actor, cheerers, chooseStep, forOne, hugStep, stopStep } from '../ui/routine';

const SIZE = 190; // a chimp on the hill
const GROUND = 738; // where feet go
const HOME = 440; // the left chimp's place (the right one mirrors it)
const TREE = 640; // the trunk
/** Where the kite is stuck: in the crown, far too high to jump to. */
const STUCK: [number, number] = [640, 250];
/** Where the wind takes it at the end: the very top of the tree, too high for both chimps together. */
const TOP: [number, number] = [736, 176];
const CHEERS = ['I can help!', 'Ask me!', "I'm here!"];

/** A knot in the kite string: a scribbled loop that a tap pulls straight. */
const knotArt = () =>
  svg(`<svg viewBox="0 0 100 100" width="104" height="104" aria-hidden="true">
    <g fill="none" stroke-linecap="round"><path d="M10 64 C36 20 86 22 74 54 C64 80 30 78 34 48 C38 22 76 40 92 58" stroke="#fff" stroke-width="15"/>
    <path d="M10 64 C36 20 86 22 74 54 C64 80 30 78 34 48 C38 22 76 40 92 58" stroke="#e8483f" stroke-width="8"/></g></svg>`);

/**
 * Habit 5, asking for help. The kite is stuck in the tree. Both chimps have a try; one says it will
 * do it by itself. Stop, hug, choose to ask: "Can you help me, please?" The friend gives a boost.
 * Then the friend's string is in a tangle and it gives up, until it remembers it can ask too.
 * Last, the kite is too high for both of them, so they ask a grown-up.
 */
export async function askScene(ctx: Ctx) {
  const players = session.players;
  const duo = players.length === 2;
  ctx.root.append(backdrop('kitehill'));
  banners(ctx, players);
  homeButton(ctx);

  const leftP = players[0];
  const rightP = duo ? players[1] : other(players[0]);
  const L: Actor = { p: leftP, chimp: makeChimp(ctx, leftP, HOME, GROUND, SIZE), ux: 320, human: true };
  const R: Actor = { p: rightP, chimp: makeChimp(ctx, rightP, 1280 - HOME, GROUND, SIZE, true), ux: duo ? 960 : 320, human: duo };
  const actors = [L, R];
  actors.forEach((a) => (a.chimp.el.style.zIndex = '7'));
  // whose chimp is stuck first swaps each time they play
  const lead = duo && (leftP.plays.ask ?? 0) % 2 === 1 ? R : L;
  const friend = lead === L ? R : L;
  const homeX = (a: Actor) => (a === L ? HOME : 1280 - HOME);
  const side = (a: Actor) => (a === L ? -1 : 1);
  const walk = (a: Actor, cx: number, footY = GROUND, ms = 600) => glide(a.chimp.el, cx - SIZE / 2, footY - a.chimp.el.offsetHeight, ms, 'ease-in-out');

  const kite = tapItem('kite', 124, STUCK[0], STUCK[1], 'kite');
  kite.style.zIndex = '8';
  kite.style.transform = 'rotate(24deg)';
  ctx.root.append(kite);

  /* ---------- everybody has a try first, so asking is not the easy way out ---------- */
  sfx.whoosh();
  await ctx.say('a.stuck');
  const jumps = new Map<Actor, number>(actors.map((a) => [a, 0]));
  const jump = (a: Actor) => {
    const n = jumps.get(a)!;
    jumps.set(a, n + 1);
    // each jump is a little higher than the last, and none is nearly high enough
    const up = [70, 100, 130, 60][Math.min(n, 3)];
    a.chimp.el.animate([{ transform: 'translateY(0)' }, { transform: `translateY(-${up}px)`, offset: 0.45 }, { transform: 'translateY(0)' }], { duration: FAST ? 30 : 560, easing: 'ease-out' });
    sfx.boing();
  };
  const tried = new Promise<void>((res) => {
    actors.filter((a) => a.human).forEach((a) =>
      ctx.on(a.chimp.el, () => {
        if (jumps.get(a)! >= 3) return;
        ctx.poke();
        jump(a);
        if (jumps.get(a)! >= 3) {
          // this child has had their three tries: their chimp stops wiggling
          a.chimp.el.classList.remove('nudge');
          a.chimp.el.classList.add('settled');
        }
        // a chimp with no child behind it has a try alongside
        actors.filter((x) => !x.human && jumps.get(x)! < 3).forEach((x) => setTimeout(() => ctx.alive && jump(x), 220));
        if (actors.filter((x) => x.human).every((x) => jumps.get(x)! >= 3)) setTimeout(res, FAST ? 30 : 620);
      }),
    );
  });
  await ctx.prompt('a.try', actors.filter((a) => a.human).map((a) => a.chimp.el), tried);
  actors.forEach((a) => a.chimp.el.classList.remove('nudge', 'settled'));

  // the chimp will not be helped
  lead.chimp.setMood('angry');
  sfx.uhoh();
  await ctx.say('a.self', lead.chimp);
  // The other child's chimp would like to help, and says so for as long as the choice takes.
  const crowd = cheerers(ctx, actors, CHEERS);
  crowd.start([friend], lead);
  if (friend.human) {
    friend.chimp.el.classList.add('nudge');
    await forOne(ctx, friend, () => ctx.say('sh.cheer'));
  } else crowd.cheer(friend);

  await stopStep(ctx, [lead]);
  await hugStep(ctx, [lead]);
  if (!friend.human) crowd.cheer(friend);
  await ctx.say('a.feel');

  await chooseStep(ctx, lead, [
    {
      id: 'alone', pic: 'strong', line: 'a.c.alone',
      bad: async () => {
        // deliberately dull: one more small jump, no nearer
        jumps.set(lead, 3);
        jump(lead);
        await ctx.wait(650);
        await ctx.say('a.alone.result');
        lead.chimp.setMood('sad');
        await ctx.say('a.alone.result2');
        lead.chimp.setMood('oops');
      },
    },
    { id: 'ask', pic: 'speech', line: 'a.c.ask' },
  ]);

  /** The asker says the words; then its child, if it has one, has time to say them too. */
  const askAloud = async (asker: Actor, helper: Actor) => {
    asker.chimp.setMood('calm');
    await ctx.say('a.ask', asker.chimp);
    if (asker.human)
      await forOne(ctx, asker, async () => {
        const done = sayCue(ctx, asker.p, asker.chimp.el, 'Can you help me?');
        await ctx.say('a.say');
        await ctx.wait(3000);
        done();
      });
    helper.chimp.setMood('joy');
    helper.chimp.act('jump', 600);
    await ctx.say('a.yes', helper.chimp);
    asker.chimp.setMood('happy');
  };
  await askAloud(lead, friend);
  crowd.stop();
  friend.chimp.el.classList.remove('nudge');

  /* ---------- the boost: it takes both of them, one after the other ---------- */
  await walk(friend, TREE);
  // arms up, standing still: ready to lift
  friend.chimp.setMood('joy');
  friend.chimp.el.dataset.anim = 'idle';
  friend.chimp.el.style.zIndex = '6';
  lead.chimp.act('jump', 500);
  let lift = GROUND - 118; // held up by the helper; three boosts put it on the helper's shoulders, just under the kite
  await walk(lead, TREE, lift, 520);
  const boost = async () => {
    lift -= 28;
    friend.chimp.act('nod', 300);
    sfx.boing();
    await walk(lead, TREE, lift, 260);
  };
  if (friend.human) {
    let n = 0;
    const lifted = new Promise<void>((res) => {
      ctx.on(friend.chimp.el, async () => {
        if (n >= 3) return;
        n++;
        ctx.poke();
        await boost();
        if (n === 3) res();
      });
    });
    await forOne(ctx, friend, () => ctx.prompt('a.boost', [friend.chimp.el], lifted));
    friend.chimp.el.classList.remove('nudge');
  } else {
    for (let i = 0; i < 3; i++) {
      await ctx.wait(450);
      await boost();
    }
  }
  if (lead.human) await forOne(ctx, lead, () => ctx.prompt('a.grab', [kite], ctx.tap(kite)));
  else await ctx.wait(500);
  kite.classList.remove('nudge', 'pop-in');
  kite.classList.add('settled');
  sfx.yay();
  sparkles(ctx.root, STUCK[0], STUCK[1], 5);
  // down they come, with the kite
  const hold = (a: Actor): [number, number] => [homeX(a) + side(a) * 118, GROUND - 200];
  await Promise.all([walk(lead, homeX(lead)), walk(friend, homeX(friend)), moveTo(kite, ...hold(lead), 600, 'ease-in-out')]);
  kite.style.transform = `rotate(${lead === L ? -12 : 12}deg)`;
  friend.chimp.el.style.zIndex = '7';
  friend.chimp.setMood('joy');
  lead.chimp.setMood('joy');
  hearts(ctx.root, 640, 420, 6);
  await ctx.say('a.thanks', lead.chimp);
  actors.forEach((a) => a.chimp.setMood('happy'));

  /* ---------- the other way round: the friend's string is in a tangle, and it gives up ---------- */
  await moveTo(kite, ...hold(friend), 700, 'ease-in-out');
  kite.style.transform = `rotate(${friend === L ? -12 : 12}deg)`;
  // the knots lie on the helper's half (the helper is now the chimp that was helped)
  const kx = (x: number) => (lead === L ? x : 1280 - x);
  const spots: [number, number][] = [[kx(96), 612], [kx(232), 560], [kx(292), 686]];
  const [fx, fy] = hold(friend);
  const string = svg(`<svg class="abs" viewBox="0 0 1280 800" width="1280" height="800" style="left:0;top:0;z-index:5;pointer-events:none" aria-hidden="true">
    <path d="M${fx} ${fy + 50} Q${fx} 690 ${TREE} 700 T${spots[2][0]} ${spots[2][1]} T${spots[1][0]} ${spots[1][1]} T${spots[0][0]} ${spots[0][1]}" fill="none" stroke="#e8483f" stroke-width="6" stroke-linecap="round"/></svg>`);
  ctx.root.append(string);
  const knots = spots.map(([x, y], i) => {
    const k = h('div', { class: 'abs tappable pop-in knot', 'data-test': `knot-${i}` }, knotArt());
    Object.assign(k.style, { left: `${x - 65}px`, top: `${y - 65}px`, animationDelay: `${i * 0.1}s` });
    ctx.root.append(k);
    return k;
  });
  sfx.uhoh();
  friend.chimp.setMood('sad');
  await ctx.say('a.giveup', friend.chimp);
  lead.chimp.act('jump', 600);
  await ctx.say('a.askme', lead.chimp);
  await askAloud(friend, lead);
  lead.chimp.el.dataset.anim = 'idle';
  let undone = 0;
  const untied = new Promise<void>((res) => {
    knots.forEach((k) =>
      ctx.on(k, () => {
        if (k.classList.contains('settled')) return;
        k.classList.add('settled', 'fade-out');
        k.classList.remove('nudge');
        sfx.pop();
        setTimeout(() => k.remove(), 420);
        if (++undone === knots.length) res();
      }),
    );
  });
  if (lead.human) await forOne(ctx, lead, () => ctx.prompt('a.knots', knots, untied));
  string.remove();
  sfx.chime();
  actors.forEach((a) => a.chimp.setMood('joy'));
  await ctx.say('a.thanks', friend.chimp);
  actors.forEach((a) => a.chimp.setMood('happy'));

  /* ---------- flying it together, until the wind takes it too high for both ---------- */
  await moveTo(kite, TREE, 470, 600, 'ease-in-out');
  kite.style.transform = '';
  kite.classList.remove('settled');
  let ups = 0;
  const flown = new Promise<void>((res) => {
    ctx.on(kite, async () => {
      if (ups >= 4) return;
      ups++;
      ctx.poke();
      sfx.whoosh();
      actors.forEach((a) => a.chimp.act('jump', 500));
      await moveTo(kite, TREE + (ups % 2 ? 46 : -46), 470 - ups * 44, 320, 'ease-out');
      if (ups === 4) res();
    });
  });
  await ctx.prompt('a.fly', [kite], flown);
  kite.classList.remove('nudge');
  kite.classList.add('settled');
  sfx.whoosh();
  await moveTo(kite, ...TOP, 700, 'ease-in');
  kite.style.transform = 'rotate(-20deg)';
  actors.forEach((a) => a.chimp.setMood('oops'));
  sfx.uhoh();
  // Nana Owl is the grown-up to ask. She stands between the chimps, where either child can reach her.
  const nana = owl(ctx, TREE, GROUND + 8, 176);
  Object.assign(nana.el.style, { zIndex: '8', pointerEvents: 'auto' });
  nana.el.classList.add('tappable');
  nana.el.dataset.test = 'owl';
  await ctx.prompt('a.high', [nana.el], ctx.tap(nana.el));
  nana.el.classList.remove('nudge');
  sfx.pop();
  lead.chimp.setMood('calm');
  await ctx.say('a.owl.ask', lead.chimp);
  await ctx.say('a.owl.yes', nana);
  // she flies up and brings it down
  nana.el.classList.remove('bob', 'pop-in');
  const perch = { left: nana.el.offsetLeft, top: nana.el.offsetTop };
  await glide(nana.el, TOP[0] - 150, TOP[1] - 60, 800, 'ease-in-out');
  await Promise.all([glide(nana.el, perch.left, perch.top, 800, 'ease-in-out'), moveTo(kite, TREE, 392, 800, 'ease-in-out')]);
  kite.style.transform = '';
  kite.classList.add('bob');
  nana.el.classList.add('bob');
  actors.forEach((a) => a.chimp.setMood('joy'));
  sfx.yay();
  hearts(ctx.root, 640, 380, 7);
  sparkles(ctx.root, 640, 340, 6);
  await ctx.say('a.sooner', lead.chimp);
  await ctx.say('a.done');
  players.forEach((p) => notePlay(p, 'ask'));
  await missionCard(ctx, 'mission.ask', [
    { pic: 'hand', word: 'Stop', say: 'ms.stop' },
    { pic: 'speech', word: 'Ask', say: 'ms.ask.2' },
    { pic: 'together', word: 'Together', say: 'ms.ask.3' },
  ]);
  go('disco');
}
