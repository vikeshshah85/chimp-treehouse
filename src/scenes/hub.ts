import { backdrop, emoji, type EmojiName } from '../art/emoji';
import type { Mood } from '../chars/chimp';
import { h, svg } from '../core/dom';
import { go, type Ctx } from '../core/scene';
import { sfx } from '../core/sfx';
import { endings, getBlob, notPlayedThisWeek, persist, save, session, sessionProgress, timeLeft } from '../core/store';
import { extras } from '../recall/card';
import { FAST, playBlob } from '../core/voice';
import { grownButton } from '../ui/grown';
import { banners, makeChimp, sparkles, zoneOf } from '../ui/parts';
import { boat } from '../ui/vehicles';
import { type Actor, hugStep, markStep, pickStep, STEPS } from '../ui/routine';

const FEELINGS: { id: string; pic: EmojiName; mood: Mood; word: string }[] = [
  { id: 'happy', pic: 'happy', mood: 'joy', word: 'happy' },
  { id: 'sad', pic: 'sad', mood: 'sad', word: 'sad' },
  { id: 'cross', pic: 'cross', mood: 'grumpy', word: 'cross' },
  { id: 'worried', pic: 'worried', mood: 'scared', word: 'worried' },
  { id: 'excited', pic: 'excited', mood: 'excited', word: 'excited' },
  { id: 'tired', pic: 'tired', mood: 'sleepy', word: 'tired' },
];

/** What helps a chimp that is sad, cross or worried: all good choices, all things to do for real. */
const HELPS: { id: string; pic: EmojiName; line: string }[] = [
  { id: 'cuddle', pic: 'cuddle', line: 'ck.c.cuddle' },
  { id: 'tell', pic: 'speech', line: 'ck.c.tell' },
  { id: 'breath', pic: 'wind', line: 'ck.c.breath' },
];

/** "How is your chimp feeling today?" Naming the feeling is the first skill. */
export async function checkinScene(ctx: Ctx) {
  const players = session.players;
  const n = players.length;
  ctx.root.append(backdrop('hill'));
  banners(ctx, players);
  const cols = players.map((_, i) => (n === 1 ? 320 : zoneOf(i, 2).x0));
  const chimps = players.map((p, i) => makeChimp(ctx, p, cols[i] + 130, 750, 210));
  const picked: string[] = [];
  const faces = new Map<string, HTMLElement[]>();

  const all = Promise.all(
    players.map(
      (p, i) =>
        new Promise<void>((res) => {
          const btns: HTMLElement[] = [];
          FEELINGS.forEach((f, k) => {
            const b = h('button', { class: 'card small tappable pop-in', 'data-test': `feel-${p.id}-${f.id}` }, emoji(f.pic, 84), h('span', null, f.word));
            Object.assign(b.style, { position: 'absolute', width: '124px', minHeight: '0', padding: '10px 4px 8px', left: `${cols[i] + 240 + (k % 3) * 132}px`, top: `${220 + Math.floor(k / 3) * 160}px` });
            ctx.root.append(b);
            btns.push(b);
            faces.set(f.id, [...(faces.get(f.id) ?? []), b]);
            ctx.on(b, () => {
              if (picked[i]) return;
              picked[i] = f.id;
              sfx.pop();
              btns.forEach((o) => { o.classList.add('dim', 'settled'); o.classList.remove('nudge'); });
              b.classList.remove('dim');
              b.classList.add('chosen');
              chimps[i].setMood(f.mood);
              p.feelings.push({ t: Date.now(), f: f.id });
              if (p.feelings.length > 200) p.feelings.shift();
              res();
            });
          });
        }),
    ),
  );
  await ctx.promptEach('check.ask', FEELINGS.map((f) => ({ line: `check.${f.id}`, targets: faces.get(f.id) ?? [] })), all);
  persist();
  session.checkedIn = true;
  await ctx.wait(400);
  // say each pick back and accept it, whatever it is
  if (n === 1) await ctx.say(`check.r.${picked[0]}`);
  else {
    for (const id of [...new Set(picked)]) await ctx.say(`check.${id}`);
    await ctx.say('check.r.both');
  }
  await ctx.wait(400);

  // A sad, cross or worried chimp gets a short Stop, Hug, Choose straight away: a hug, then
  // something that helps in real life. Every choice is a good one.
  const upset = players.map((p, i) => ({ p, i })).filter(({ i }) => ['sad', 'cross', 'worried'].includes(picked[i]));
  if (upset.length) {
    faces.forEach((list) => list.forEach((b) => b.remove()));
    const actors: Actor[] = upset.map(({ p, i }) => ({ p, chimp: chimps[i], ux: cols[i] + 320, human: true }));
    markStep(ctx, 'stop');
    actors.forEach((a) => a.chimp.el.classList.add('frozen'));
    await ctx.say('ck.help');
    await hugStep(ctx, actors);
    markStep(ctx, 'choose');
    await pickStep(ctx, actors, HELPS, 'ck.choose', 150);
    markStep(ctx, 'done');
    actors.forEach((a) => a.chimp.setMood('calm'));
    await ctx.say('ck.done');
    await ctx.wait(400);
  }

  // Anything a grown-up spotted in real life since last time?
  const fresh = players.flatMap((p, i) => p.spotted.filter((s) => !s.shown).slice(0, 3).map((s) => ({ p, i, s })));
  if (fresh.length) {
    sfx.yay();
    await ctx.say('spot.intro');
    for (const { i, s } of fresh) {
      chimps[i].setMood('joy');
      sparkles(ctx.root, cols[i] + 130, 560, 7);
      sfx.sparkle();
      const known = HABITS.includes(s.habit) ? s.habit : 'other';
      await ctx.say(`spot.${known}`);
      if (s.clip) {
        const blob = await getBlob(s.clip);
        if (blob) await playBlob(blob);
        ctx.check();
      }
      s.shown = true;
      await ctx.wait(500);
    }
    persist();
  }
  go('hub');
}

/**
 * The places. Each keeps its own spot, so a child who cannot read finds it by where it is.
 * Six are downstairs; the four newer ones are upstairs, up the ladder.
 */
const PLACES: { id: string; scene: string; pic: EmojiName; label: string; up?: boolean; slot: number }[] = [
  { id: 'sorry', scene: 'sorry', pic: 'bricks', label: 'Sorry', slot: 0 },
  { id: 'kind', scene: 'kind', pic: 'heart', label: 'Kind', slot: 1 },
  { id: 'no', scene: 'no', pic: 'biscuit', label: 'No', slot: 2 },
  { id: 'share', scene: 'share', pic: 'train', label: 'Share', slot: 3 },
  { id: 'try', scene: 'try', pic: 'frogface', label: 'Try', slot: 4 },
  { id: 'job', scene: 'job', pic: 'teddy', label: 'Jobs', slot: 5 },
  { id: 'ask', scene: 'ask', pic: 'kite', label: 'Help', up: true, slot: 0 },
  { id: 'manners', scene: 'manners', pic: 'bubbles', label: 'Please', up: true, slot: 1 },
  { id: 'feel', scene: 'feel', pic: 'balloon', label: 'Tell', up: true, slot: 2 },
  // (a smiling face, not a sun: the treehouse sky has a sun of its own, and children tapped that instead)
  { id: 'smile', scene: 'smile', pic: 'happy', label: 'Smile', up: true, slot: 3 },
];
/** Every habit that has a place (and so a "spotted in real life" line). */
export const HABITS = PLACES.map((p) => p.id);
/**
 * Upstairs also has the storybook (the "Meet your chimp" story again, with the mirror screen at
 * the end) and the Stop, Hug, Choose poster (just the mirror screen). They are not places: using
 * them does not pass the hat, and they never sparkle.
 */
const EXTRAS: { id: string; scene: string; params?: unknown; pic: EmojiName | 'trio'; label: string; slot: number }[] = [
  { id: 'practice', scene: 'practice', pic: 'trio', label: 'Do it', slot: 4 },
  { id: 'story', scene: 'meet', params: { story: true }, pic: 'storybook', label: 'Story', slot: 5 },
];

/** One player: a single row of six across the screen, above the chimp (on both floors). */
const ROW = (k: number): [number, number] => [32 + 208 * k, 366];
/** Two players: on the chooser's half (the left half here; the right half mirrors it), in two rows of three. */
const GRID = (k: number, right: boolean): [number, number] => [[24, 220, 416][k % 3] + (right ? 664 : 0), k < 3 ? 128 : 344];
/** The ladder between downstairs and upstairs: always in the bottom corner of the chooser's side. */
const LADDER = (turn: number): [number, number] => [turn === 0 ? 28 : 1076, 596];

/**
 * The sparkle: a big and a small four-pointed star, bright pink with a gold edge. Pink is in none
 * of the treehouse picture, so it stays clear over the leaves, the trunk and the yellow door.
 */
function sparkle() {
  const star = (cx: number, cy: number, r: number) =>
    Array.from({ length: 8 }, (_, k) => {
      const a = (k * Math.PI) / 4 - Math.PI / 2;
      const d = k % 2 ? r * 0.36 : r;
      return `${(cx + d * Math.cos(a)).toFixed(1)},${(cy + d * Math.sin(a)).toFixed(1)}`;
    }).join(' ');
  return svg(`<svg viewBox="0 0 100 100" aria-hidden="true"><g fill="#ff3d9a" stroke="#ffc21a" stroke-width="10" stroke-linejoin="round" paint-order="stroke">
    <polygon points="${star(44, 56, 42)}"/><polygon points="${star(82, 20, 18)}"/></g></svg>`);
}

let welcomed = 0;
/** Which floors have had their places read aloud in this session (the list is long, so it is read once). */
const readOut = { session: 0, down: false, up: false };

/** The treehouse: choose where to play. The sun shows how much playtime is left. */
export async function hubScene(ctx: Ctx, params?: { up?: boolean }) {
  if (!session.active) return go('start');
  if (timeLeft() <= 0) return go('ending');
  const players = session.players;
  // `params` is only given when the ladder has just been used; coming back from a game is always downstairs
  const up = !!params?.up;
  const viaLadder = !!params;
  ctx.root.append(backdrop(up ? 'hub2' : 'hub'));
  const tint = h('div', { class: 'tint' });
  const sun = h('div', { class: 'sun' });
  ctx.root.append(sun, tint);
  grownButton(ctx);

  const paint = () => {
    const p = sessionProgress();
    sun.style.left = `${60 + p * 1040}px`;
    sun.style.top = `${30 + p * p * 300}px`;
    const dusk = Math.max(0, (p - 0.65) / 0.35);
    tint.style.opacity = String(0.55 * dusk);
  };
  paint();

  // one flower for every real-life habit a grown-up has spotted
  const spotted = save.profiles.reduce((t, p) => t + p.spotted.filter((s) => s.shown).length, 0);
  for (let i = 0; i < (up ? 0 : Math.min(spotted, 24)); i++) {
    const f = emoji('flower', 44, 'flower');
    f.style.left = `${30 + ((i * 97) % 1200)}px`;
    f.style.top = `${722 + ((i * 37) % 40)}px`;
    f.style.animationDelay = `${i * 0.05}s`;
    ctx.root.append(f);
  }

  // Two players take turns to choose the place. All the places sit on the chooser's half of the
  // screen, and the chooser's chimp wears the turn hat. (The screen cannot tell whose finger it is,
  // so this is still a rule the children keep; the layout makes it easy to keep.)
  const turn = players.length === 2 ? (save.chooser ?? 0) % 2 : -1;
  // What Zig and Nib left behind: the home card, and another day the rain. Not places either, so no hat is passed.
  const kept = endings && !up ? extras(ctx, turn) : [];
  const here: { id: string; scene: string; params?: unknown; pic: EmojiName | 'trio'; label: string; slot: number; extra?: boolean }[] = [
    ...PLACES.filter((pl) => !!pl.up === up),
    ...(up ? EXTRAS.map((x) => ({ ...x, extra: true })) : []),
  ];
  const fresh = (pl: { id: string; extra?: boolean }) => !pl.extra && notPlayedThisWeek(players, pl.id);
  const places = here.map((pl) => {
    const size = turn < 0 ? 96 : 88;
    const pic = pl.pic === 'trio' ? h('div', { class: 'pic trio' }, ...STEPS.map((st) => emoji(st.pic, Math.round(size * 0.5)))) : h('div', { class: 'pic' }, emoji(pl.pic, size));
    const b = h('button', { class: 'place tappable pop-in', 'data-test': `place-${pl.id}` }, pic, h('div', { class: 'label' }, pl.label));
    const [x, y] = turn < 0 ? ROW(pl.slot) : GRID(pl.slot, turn === 1);
    b.style.left = `${x}px`;
    b.style.top = `${y}px`;
    if (turn >= 0) b.classList.add('half');
    // A small, slow sparkle on a place that nobody playing today has played this week. It is only
    // a nudge: nothing is hidden, counted or said, and it goes once the place has been played.
    if (fresh(pl)) {
      b.dataset.fresh = '1';
      b.append(h('div', { class: 'fresh' }, sparkle()));
    }
    ctx.root.append(b);
    return b;
  });
  // The ladder goes to the other floor. It sparkles when something up there has not been played this week.
  const ladder = h(
    'button',
    { class: 'place half ladder tappable pop-in', 'data-test': 'ladder' },
    h('div', { class: 'pic' }, emoji('ladder', 84), h('div', { class: `arrow ${up ? 'down' : 'up'}` })),
    h('div', { class: 'label' }, up ? 'Down' : 'Up'),
  );
  const [lx, ly] = LADDER(turn < 0 ? 1 : turn);
  ladder.style.left = `${lx}px`;
  ladder.style.top = `${ly}px`;
  // Beside the "Up" ladder are small pictures of the places it leads to, so a child looking for
  // the kite can see where it is without being able to read.
  if (!up) {
    const minis = h('div', { class: `minis ${lx > 640 ? 'l' : 'r'}` }, ...PLACES.filter((pl) => pl.up).map((pl) => h('span', null, emoji(pl.pic, 34))), h('span', null, emoji('storybook', 34)));
    ladder.append(minis);
  }
  // The treehouse picture has a ladder of its own (and upstairs, a hatch). A child who taps that
  // has the right idea, so it works as well.
  const drawn = h('div', { class: 'abs tappable', 'data-test': 'ladder-art' });
  Object.assign(drawn.style, up ? { left: '1030px', top: '620px', width: '236px', height: '136px', zIndex: '5' } : { left: '972px', top: '258px', width: '176px', height: '226px', zIndex: '5' });
  ctx.root.append(drawn);
  if (!up && PLACES.some((pl) => pl.up && fresh(pl))) {
    ladder.dataset.fresh = '1';
    ladder.append(h('div', { class: 'fresh' }, sparkle()));
  }
  ctx.root.append(ladder);
  // The boat to the island, in the corner across from the ladder, with the Snow Party's present on
  // board while a grown-up has the party switched on. The island is an extra, not a place: going
  // there does not pass the hat, and the boat never sparkles.
  const sail = up ? null : h('button', { class: 'party tappable pop-in', 'data-test': 'place-island' }, boat(164, save.settings.snow), h('div', { class: 'label' }, 'Boat'));
  if (sail) {
    sail.style.left = `${lx > 640 ? 28 : 1076}px`;
    sail.style.top = `${ly}px`;
    ctx.root.append(sail);
  }
  // The places take no taps for the first moment, so a finger that was still tapping in the
  // last scene (the disco, say) cannot choose by accident. Then they answer straight away.
  // (The time warning, when there is one, is also heard in full first.)
  // A child who is still tapping where the disco chimp was is not choosing either: the places
  // wait for a short pause in the tapping (but never longer than four seconds in all).
  let settled = false;
  let ready = false;
  let lastTouch = performance.now();
  const noteTouch = () => (lastTouch = performance.now());
  ctx.root.addEventListener('pointerdown', noteTouch, true);
  ctx.onEnd(() => ctx.root.removeEventListener('pointerdown', noteTouch, true));
  (async () => {
    const t0 = performance.now();
    await ctx.wait(1200);
    while (!FAST && performance.now() - lastTouch < 600 && performance.now() - t0 < 4000) await ctx.wait(100, true);
    settled = true;
  })().catch(() => {});
  // a choice is a place (its number here), the ladder (-1), the boat (-2) or an extra (-3, -4)
  const choice = new Promise<number>((res) => {
    kept.forEach((k, idx) => ctx.on(k.el, () => settled && ready && res(-3 - idx)));
    [...places, ladder, drawn].forEach((b, idx) => ctx.on(b, () => settled && ready && res(b === ladder || b === drawn ? -1 : idx)));
    if (sail) ctx.on(sail, () => settled && ready && res(-2));
  });

  // (two chimps move over a little when there is something beside the ladder)
  const spots = players.length === 1 ? [640] : !kept.length ? [520, 760] : turn === 0 ? [700, 880] : [400, 580];
  const chimps = players.map((p, i) => makeChimp(ctx, p, spots[i], 770, 150, i === 1));
  chimps.forEach((c, i) =>
    ctx.on(c.el, () => {
      sfx.boing();
      c.act(i % 2 ? 'spin' : 'jump', 700);
    }),
  );
  void zoneOf;
  const chooser = turn < 0 ? null : chimps[turn];
  if (chooser) {
    chooser.setHat(true);
  }

  let leaving = false;
  const timer = window.setInterval(() => {
    paint();
    if (leaving) return;
    if (timeLeft() <= 0) {
      leaving = true;
      go('ending');
    }
  }, 1000);
  ctx.onEnd(() => clearInterval(timer));

  const firstVisit = !viaLadder && welcomed !== session.startedAt;
  welcomed = session.startedAt;
  // a warning before the end, said in full before anything else, so stopping is never a surprise
  if (timeLeft() < 180_000 && !session.warned) {
    session.warned = true;
    sfx.chime();
    await ctx.say('hub.warn');
  }
  ready = true;
  if (chooser && !viaLadder) {
    // a tap on a place cuts the hat line short: the places are never dead while somebody talks
    chooser.act('jump', 700);
    await Promise.race([ctx.say('hub.turn'), choice]);
  }
  // Each place is named aloud while it wiggles, so a child who cannot read can still choose.
  // That takes a while, so it is done once for each floor in a session. On later visits the
  // places just wiggle after a short question, and the names are read again only if nobody
  // chooses for a few seconds.
  let chosen: number | undefined;
  void choice.then((v) => (chosen = v));
  if (readOut.session !== session.startedAt) Object.assign(readOut, { session: session.startedAt, down: false, up: false });
  const floor = up ? 'up' : 'down';
  if (readOut[floor]) {
    const all = [...places, ...(sail ? [sail] : []), ladder];
    all.forEach((b) => b.classList.add('nudge'));
    await Promise.race([ctx.say('hub.where'), choice]);
    await Promise.race([ctx.wait(FAST ? 500 : 7000, true), choice]);
    all.forEach((b) => b.classList.remove('nudge'));
  }
  readOut[floor] = true;
  const i = chosen ?? await ctx.promptEach(
    firstVisit ? 'hub.welcome' : 'hub.where',
    [...here.map((pl, k) => ({ line: `hub.${pl.id}`, targets: [places[k]] })), ...(sail ? [{ line: 'hub.island', targets: [sail] }] : []), { line: up ? 'hub.down' : 'hub.up', targets: [ladder] }],
    choice,
  );
  leaving = true;
  sfx.pop();
  kept.forEach((k, idx) => i !== -3 - idx && k.el.classList.add('fade-out'));
  if (i <= -3) {
    [...places, ladder, ...(sail ? [sail] : [])].forEach((b) => b.classList.add('fade-out'));
    await ctx.wait(350);
    return go(kept[-3 - i].to);
  }
  if (i === -2) {
    [...places, ladder].forEach((b) => b.classList.add('fade-out'));
    chimps.forEach((c) => c.setMood('joy'));
    await ctx.say('hub.island');
    return go('island');
  }
  if (i < 0) {
    // up or down the ladder: the same child is still choosing
    places.forEach((b) => b.classList.add('fade-out'));
    await ctx.wait(250);
    return go('hub', { up: !up });
  }
  if (chooser && !here[i].extra) {
    save.chooser = (save.chooser ?? 0) + 1;
    persist();
  }
  [...places, ladder, ...(sail ? [sail] : [])].forEach((b, idx) => idx !== i && b.classList.add('fade-out'));
  chimps.forEach((c) => c.setMood('joy'));
  await ctx.say(`hub.${here[i].id}`);
  go(here[i].scene, here[i].params);
}
