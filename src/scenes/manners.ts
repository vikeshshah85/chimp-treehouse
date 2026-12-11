import { backdrop, emoji, type EmojiName } from '../art/emoji';
import { h, rand, svg } from '../core/dom';
import { glide } from '../core/input';
import { go, type Ctx } from '../core/scene';
import { sfx } from '../core/sfx';
import { notePlay, other, session } from '../core/store';
import { banners, centreOf, hearts, homeButton, makeChimp, missionCard, moveTo, sayCue, villager } from '../ui/parts';
import { type Actor, cheerers, chooseStep, forOne, hugStep, stopStep } from '../ui/routine';

const SIZE = 200;
const GROUND = 745;
const HOME = 128; // the left chimp waits here, beside the stall (the right one mirrors it)
const BEHIND = 452; // and stands here, behind the counter, when it is helping
const CHEERS = ['My turn next!', 'Bubbles!', 'Ooh!'];
const RINGS = ['#ffb92e', '#ff7fa6', '#3fb8af'];

/** A bubble wand: a ring on a stick. With a picture in the ring, wands can be told apart by more than colour. */
function wandArt(colour: string, size = 110) {
  return svg(`<svg viewBox="0 0 100 150" width="${(size * 100) / 150}" height="${size}" aria-hidden="true">
    <rect x="45" y="78" width="10" height="68" rx="5" fill="${colour}"/>
    <circle cx="50" cy="44" r="34" fill="rgba(255,255,255,.55)" stroke="${colour}" stroke-width="10"/>
    <path d="M30 30 Q40 16 56 16" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".9"/></svg>`);
}
function wand(colour: string, test: string, pic?: EmojiName) {
  const el = h('div', { class: 'abs tappable pop-in wand', 'data-test': test }, wandArt(colour));
  if (pic) {
    const p = emoji(pic, 34);
    Object.assign(p.style, { position: 'absolute', left: '48px', top: '22px' });
    el.append(p);
  }
  return el;
}
const put = (el: HTMLElement, cx: number, cy: number) => Object.assign(el.style, { left: `${cx - 65}px`, top: `${cy - 65}px` });

/**
 * Habit 6, showing good manners. The hedgehog has a bubble stall, and the chimp shouts and grabs.
 * Stop, hug, choose to say please; the wand comes with a thank you. Then the chimps help behind
 * the stall, and hear how please and thank you sound from the other side of the counter.
 */
export async function mannersScene(ctx: Ctx) {
  const players = session.players;
  const duo = players.length === 2;
  ctx.root.append(backdrop('glade'));
  // the stall: posts and awning behind, counter in front, so the chimps can stand behind it later
  ctx.root.append(
    svg(`<svg class="abs" viewBox="0 0 1280 800" width="1280" height="800" style="left:0;top:0;z-index:2;pointer-events:none" aria-hidden="true">
      <defs><pattern id="stripes" width="80" height="10" patternUnits="userSpaceOnUse"><rect width="40" height="10" fill="#ff6b5e"/><rect x="40" width="40" height="10" fill="#fff6e3"/></pattern></defs>
      <g fill="#b9783f"><rect x="270" y="262" width="18" height="310" rx="6"/><rect x="992" y="262" width="18" height="310" rx="6"/></g>
      <rect x="236" y="214" width="808" height="70" rx="14" fill="url(#stripes)"/>
      ${Array.from({ length: 20 }, (_, i) => `<circle cx="${256 + i * 40.4}" cy="284" r="20.200" fill="${i % 2 ? '#fff6e3' : '#ff6b5e'}"/>`).join('')}
    </svg>`),
    svg(`<svg class="abs" viewBox="0 0 1280 800" width="1280" height="800" style="left:0;top:0;z-index:6;pointer-events:none" aria-hidden="true">
      <rect x="262" y="566" width="756" height="150" rx="12" fill="#b9783f"/>
      <g stroke="#a36a35" stroke-width="4">${[388, 514, 640, 766, 892].map((x) => `<path d="M${x} 574 V710"/>`).join('')}</g>
      <rect x="246" y="548" width="788" height="26" rx="12" fill="#d9a25f"/>
      <rect x="246" y="566" width="788" height="8" rx="4" fill="rgba(0,0,0,.12)"/>
    </svg>`),
  );
  banners(ctx, players);
  homeButton(ctx);

  const hog = villager(ctx, 'hedgehog', 640, 604, 186);
  const [hogSad, hogHappy] = [...hog.el.children] as HTMLElement[];
  const hogFace = (happy: boolean) => {
    hogHappy.style.opacity = happy ? '1' : '0';
    hogSad.style.opacity = happy ? '0' : '1';
  };
  hogFace(true);
  // a pot of wands on the counter
  const pot = h('div', { class: 'abs wand-pot' }, ...RINGS.map((c, i) => {
    const w = wandArt(c, 96);
    Object.assign(w.style, { position: 'absolute', left: `${i * 26}px`, top: `${[6, 0, 8][i]}px`, transform: `rotate(${[-14, 0, 14][i]}deg)` });
    return w;
  }), h('div', { class: 'cup' }));
  Object.assign(pot.style, { left: '716px', top: '462px' });
  ctx.root.append(pot);

  const leftP = players[0];
  const rightP = duo ? players[1] : other(players[0]);
  const L: Actor = { p: leftP, chimp: makeChimp(ctx, leftP, HOME, GROUND, SIZE), ux: 320, human: true };
  const R: Actor = { p: rightP, chimp: makeChimp(ctx, rightP, 1280 - HOME, GROUND, SIZE, true), ux: duo ? 960 : 320, human: duo };
  const actors = [L, R];
  actors.forEach((a) => (a.chimp.el.style.zIndex = '8'));
  // whose chimp grabs swaps each time they play
  const lead = duo && (leftP.plays.manners ?? 0) % 2 === 1 ? R : L;
  const friend = lead === L ? R : L;
  const homeX = (a: Actor) => (a === L ? HOME : 1280 - HOME);
  const side = (a: Actor) => (a === L ? -1 : 1);
  const walk = (a: Actor, cx: number, footY = GROUND, ms = 600, ease = 'ease-in-out') => glide(a.chimp.el, cx - SIZE / 2, footY - a.chimp.el.offsetHeight, ms, ease);

  /* ---------- bubbles ---------- */
  const bubble = (x: number, y: number) => {
    const size = rand(44, 84);
    const b = h('div', { class: 'bubble' });
    Object.assign(b.style, { left: `${x - size / 2 + rand(-26, 26)}px`, top: `${y - size / 2}px`, width: `${size}px`, height: `${size}px`, animationDuration: `${rand(1.8, 2.8)}s`, color: RINGS[Math.floor(rand(0, 3))] });
    b.style.setProperty('--drift', `${rand(-60, 60)}px`);
    ctx.root.append(b);
    setTimeout(() => b.remove(), 2900);
  };
  const blow = (x: number, y: number, n = 6) => {
    sfx.bubbles();
    for (let i = 0; i < n; i++) setTimeout(() => ctx.alive && bubble(x, y), i * 110);
  };

  /* ---------- the story ---------- */
  sfx.chime();
  await ctx.say('p.stall', hog);
  // the chimp wants one so much that it shouts and grabs
  lead.chimp.setMood('excited');
  await ctx.say('p.grab', lead.chimp);
  sfx.whoosh();
  await walk(lead, homeX(lead) - side(lead) * 150, GROUND, 240, 'ease-in');
  lead.chimp.setMood('want');
  hogFace(false);
  hog.el.classList.remove('bob');
  void glide(hog.el, hog.el.offsetLeft + side(lead) * 46, hog.el.offsetTop - 14, 200);
  sfx.uhoh();
  await ctx.say('p.oh', hog);
  // the other child's chimp is next in the queue, and waits cheerfully
  const crowd = cheerers(ctx, actors, CHEERS);
  crowd.start([friend], lead);
  if (friend.human) {
    friend.chimp.el.classList.add('nudge');
    await forOne(ctx, friend, () => ctx.say('sh.cheer'));
  } else crowd.cheer(friend);

  await stopStep(ctx, [lead]);
  await hugStep(ctx, [lead]);
  await ctx.say('p.feel');

  await chooseStep(ctx, lead, [
    {
      id: 'grab', pic: 'fist', line: 'p.c.grab',
      bad: async () => {
        // deliberately dull: the pot is lifted out of reach, and nobody gets a wand
        await glide(pot, pot.offsetLeft, pot.offsetTop - 70, 400, 'ease-out');
        await ctx.say('p.grab.result');
        lead.chimp.setMood('sad');
        await ctx.say('p.grab.result2');
        await glide(pot, pot.offsetLeft, pot.offsetTop + 70, 400, 'ease-in');
        lead.chimp.setMood('oops');
      },
    },
    { id: 'please', pic: 'speech', line: 'p.c.please' },
  ]);
  crowd.stop();
  friend.chimp.el.classList.remove('nudge');
  await walk(lead, homeX(lead), GROUND, 400);

  /** Hear the words, then have time to say them. */
  const sayIt = async (a: Actor, line: string, words: string) => {
    if (!a.human) return;
    await forOne(ctx, a, async () => {
      const done = sayCue(ctx, a.p, a.chimp.el, words);
      await ctx.say(line);
      await ctx.wait(3000);
      done();
    });
  };
  const wands = new Map<Actor, HTMLElement>();
  const blown = new Map<Actor, number>();
  /** Ask nicely, be given a wand, say thank you. `praise`: the hedgehog says how lovely that was. */
  const askNicely = async (a: Actor, n: number, praise: boolean) => {
    a.chimp.setMood('calm');
    await ctx.say('p.please', a.chimp);
    await sayIt(a, 'p.say', 'Please!');
    hogFace(true);
    hog.el.classList.add('bob');
    if (praise) await ctx.say('p.give', hog);
    const w = wand(RINGS[n], `wand-${a.p.id}`);
    w.style.zIndex = '9';
    put(w, 760, 500);
    ctx.root.append(w);
    sfx.pop();
    const c = centreOf(a.chimp.el);
    await moveTo(w, c.x - side(a) * 112, c.y - 40, 600, 'ease-in-out');
    wands.set(a, w);
    blown.set(a, 0);
    // From now on the wand blows bubbles whenever its child taps it (or their chimp): while the
    // other chimp asks, while a visitor is served, right to the end. Nobody with a wand is left idle.
    if (a.human) {
      const puff = () => {
        ctx.poke();
        const at = centreOf(w);
        blow(at.x, at.y - 30);
        a.chimp.act('nod', 400);
        blown.set(a, blown.get(a)! + 1);
      };
      ctx.on(w, puff);
      ctx.on(a.chimp.el, puff);
    }
    a.chimp.setMood('joy');
    sfx.chime();
    await ctx.say('p.thanks', a.chimp);
    await sayIt(a, 'p.say2', 'Thank you!');
    a.chimp.setMood('happy');
  };
  await askNicely(lead, 0, true);
  // the next chimp in the queue asks nicely straight away
  await askNicely(friend, 1, false);

  // and now the fun: everybody blows bubbles (three goes each, counted from here, before the story moves on)
  actors.forEach((a) => blown.set(a, 0));
  const puffed = Promise.all(
    actors.map(
      (a) =>
        new Promise<void>((res) => {
          const w = wands.get(a)!;
          if (!a.human) {
            [700, 1500, 2300].forEach((ms, i) =>
              ctx.wait(ms).then(() => {
                const c = centreOf(w);
                blow(c.x, c.y - 30);
                a.chimp.act('nod', 400);
                if (i === 2) res();
              }, () => {}),
            );
            return;
          }
          const check = () => {
            if (!ctx.alive) return;
            if (blown.get(a)! < 3) return void setTimeout(check, 80);
            // enough to carry on; the wand still blows if it is tapped again, it just stops wiggling
            w.classList.remove('nudge');
            w.classList.add('settled');
            res();
          };
          check();
        }),
    ),
  );
  await ctx.prompt('p.blow', actors.filter((a) => a.human).map((a) => wands.get(a)!), puffed);
  wands.forEach((w) => w.classList.remove('nudge'));
  await ctx.wait(600);

  /* ---------- behind the stall: hearing please and thank you from the other side ---------- */
  await ctx.say('p.turn', hog);
  wands.forEach((w) => w.classList.remove('nudge', 'settled'));
  pot.remove();
  actors.forEach((a) => {
    a.chimp.el.style.zIndex = '4';
    a.chimp.flip(false);
  });
  // they take their wands with them, so there are bubbles to blow while the other child serves
  await Promise.all(
    actors.flatMap((a) => {
      const x = a === L ? BEHIND : 1280 - BEHIND;
      const w = wands.get(a)!;
      w.style.zIndex = '5';
      return [walk(a, x, 606, 700), moveTo(w, x + side(a) * 104, 470, 700, 'ease-in-out')];
    }),
  );
  // Wands hang on the front of the stall, a set on each side. Each has its own picture as well as its own colour.
  const PICS: EmojiName[] = ['star', 'heart', 'flower'];
  const hung = new Map<string, HTMLElement>();
  [L, R].forEach((a) => {
    const order = a === L ? [0, 1, 2] : [2, 1, 0];
    order.forEach((k, i) => {
      const w = wand(RINGS[k], `serve-${a === L ? 'left' : 'right'}-${PICS[k]}`, PICS[k]);
      w.style.zIndex = '7';
      w.style.animationDelay = `${i * 0.07}s`;
      put(w, (a === L ? 330 : 710) + i * 120, 640);
      ctx.root.append(w);
      hung.set(`${a === L ? 'left' : 'right'}-${PICS[k]}`, w);
    });
  });
  sfx.pop();
  /** A visitor asks for one wand by its picture. Only that wand answers a tap; nothing is marked wrong. */
  const serve = async (who: 'tortoise' | 'frog', left: boolean, pic: EmojiName, askLine: string, thanksLine: string, quiet: boolean) => {
    const v = villager(ctx, who, left ? 124 : 1156, 752, 214);
    v.cheer();
    v.el.style.zIndex = '8';
    sfx.chime();
    // what the visitor is asking for is shown as well as said
    const want = h('div', { class: 'want pop-in' }, emoji(pic, 64));
    Object.assign(want.style, { left: `${left ? 150 : 1016}px`, top: '430px' });
    if (!left) want.classList.add('right');
    ctx.root.append(want);
    await ctx.say(askLine, v);
    // each child serves the visitor on their own side; a child playing alone serves both
    const server = (left ? L : R).human ? (left ? L : R) : L;
    // The wand on the visitor's side is the one that wiggles. A child playing alone may just as
    // well take the matching wand from the other side, and a tap on the picture in the visitor's
    // speech bubble means the same thing, so both count.
    const near = hung.get(`${left ? 'left' : 'right'}-${pic}`)!;
    const far = hung.get(`${left ? 'right' : 'left'}-${pic}`);
    const ok = [near, ...(duo || !far || far.classList.contains('settled') ? [] : [far])];
    ok.forEach((el) => el.classList.add('asked'));
    want.style.pointerEvents = 'auto';
    const w = await forOne(ctx, server, () => ctx.prompt('p.serve', [near], Promise.race([...ok.map((el) => ctx.tap(el).then(() => el)), ctx.tap(want).then(() => near)]), undefined, quiet));
    ok.forEach((el) => el.classList.remove('asked', 'nudge'));
    w.classList.remove('nudge', 'pop-in');
    w.classList.add('settled');
    w.style.zIndex = '9';
    want.remove();
    sfx.pop();
    const c = centreOf(v.el);
    await moveTo(w, c.x + (left ? 96 : -96), c.y - 20, 600, 'ease-in-out');
    server.chimp.setMood('joy');
    await ctx.say(thanksLine, v);
    blow(c.x + (left ? 96 : -96), c.y - 60, 5);
    hearts(ctx.root, c.x, c.y - 120, 4);
    server.chimp.setMood('happy');
  };
  await serve('tortoise', true, 'star', 'p.tort', 'p.ty1', false);
  await serve('frog', false, 'heart', 'p.frog', 'p.ty3', true);

  // bubbles everywhere
  actors.forEach((a) => a.chimp.setMood('joy'));
  sfx.yay();
  for (let i = 0; i < 26; i++) setTimeout(() => ctx.alive && bubble(rand(120, 1160), rand(380, 640)), i * 140);
  await ctx.say('p.proud', lead.chimp);
  await ctx.say('p.done');
  players.forEach((p) => notePlay(p, 'manners'));
  await missionCard(ctx, 'mission.manners', [
    { pic: 'hand', word: 'Stop', say: 'ms.stop' },
    { pic: 'speech', word: 'Please', say: 'ms.manners.2' },
    { pic: 'heart', word: 'Thank you', say: 'ms.manners.3' },
  ]);
  go('disco');
}
