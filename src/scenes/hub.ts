import { backdrop, emoji, type EmojiName } from '../art/emoji';
import type { Mood } from '../chars/chimp';
import { h, svg } from '../core/dom';
import { go, type Ctx } from '../core/scene';
import { sfx } from '../core/sfx';
import { getBlob, notPlayedThisWeek, persist, save, session, sessionProgress, timeLeft } from '../core/store';
import { FAST, playBlob } from '../core/voice';
import { grownButton } from '../ui/grown';
import { banners, makeChimp, sparkles, zoneOf } from '../ui/parts';

const FEELINGS: { id: string; pic: EmojiName; mood: Mood; word: string }[] = [
  { id: 'happy', pic: 'happy', mood: 'joy', word: 'happy' },
  { id: 'sad', pic: 'sad', mood: 'sad', word: 'sad' },
  { id: 'cross', pic: 'cross', mood: 'grumpy', word: 'cross' },
  { id: 'worried', pic: 'worried', mood: 'scared', word: 'worried' },
  { id: 'excited', pic: 'excited', mood: 'excited', word: 'excited' },
  { id: 'tired', pic: 'tired', mood: 'sleepy', word: 'tired' },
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

  // Anything a grown-up spotted in real life since last time?
  const fresh = players.flatMap((p, i) => p.spotted.filter((s) => !s.shown).slice(0, 3).map((s) => ({ p, i, s })));
  if (fresh.length) {
    sfx.yay();
    await ctx.say('spot.intro');
    for (const { i, s } of fresh) {
      chimps[i].setMood('joy');
      sparkles(ctx.root, cols[i] + 130, 560, 7);
      sfx.sparkle();
      const known = ['sorry', 'kind', 'no', 'share', 'try', 'job'].includes(s.habit) ? s.habit : 'other';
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

/** The six places. Each keeps its own spot, so a child who cannot read finds it by where it is. */
const PLACES: { id: string; scene: string; pic: EmojiName; label: string }[] = [
  { id: 'sorry', scene: 'sorry', pic: 'bricks', label: 'Sorry' },
  { id: 'kind', scene: 'kind', pic: 'heart', label: 'Kind' },
  { id: 'no', scene: 'no', pic: 'biscuit', label: 'No' },
  { id: 'share', scene: 'share', pic: 'train', label: 'Share' },
  { id: 'try', scene: 'try', pic: 'frogface', label: 'Try' },
  { id: 'job', scene: 'job', pic: 'teddy', label: 'Jobs' },
];

/** One player: a single row across the screen, above the chimp. */
const ROW = (k: number): [number, number] => [32 + 208 * k, 366];
/** Two players: three by two on the chooser's half (the left half here; the right half mirrors it). */
const GRID = (k: number, right: boolean): [number, number] => [[24, 220, 416][k % 3] + (right ? 664 : 0), k < 3 ? 128 : 344];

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

/** The treehouse: choose where to play. The sun shows how much playtime is left. */
export async function hubScene(ctx: Ctx) {
  if (!session.active) return go('start');
  if (timeLeft() <= 0) return go('ending');
  const players = session.players;
  ctx.root.append(backdrop('hub'));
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
  for (let i = 0; i < Math.min(spotted, 24); i++) {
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
  const places = PLACES.map((pl, k) => {
    const b = h('button', { class: 'place tappable pop-in', 'data-test': `place-${pl.id}` }, h('div', { class: 'pic' }, emoji(pl.pic, turn < 0 ? 96 : 88)), h('div', { class: 'label' }, pl.label));
    const [x, y] = turn < 0 ? ROW(k) : GRID(k, turn === 1);
    b.style.left = `${x}px`;
    b.style.top = `${y}px`;
    if (turn >= 0) b.classList.add('half');
    // A small, slow sparkle on a place that nobody playing today has played this week. It is only
    // a nudge: nothing is hidden, counted or said, and it goes once the place has been played.
    if (notPlayedThisWeek(players, pl.id)) {
      b.dataset.fresh = '1';
      b.append(h('div', { class: 'fresh' }, sparkle()));
    }
    ctx.root.append(b);
    return b;
  });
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
  const choice = new Promise<number>((res) => places.forEach((b, idx) => ctx.on(b, () => settled && ready && res(idx))));

  const spots = players.length === 1 ? [640] : [520, 760];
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

  const firstVisit = welcomed !== session.startedAt;
  welcomed = session.startedAt;
  // a warning before the end, said in full before anything else, so stopping is never a surprise
  if (timeLeft() < 180_000 && !session.warned) {
    session.warned = true;
    sfx.chime();
    await ctx.say('hub.warn');
  }
  ready = true;
  if (chooser) {
    // a tap on a place cuts the hat line short: the places are never dead while somebody talks
    chooser.act('jump', 700);
    await Promise.race([ctx.say('hub.turn'), choice]);
  }
  // each place is named aloud while it wiggles, so a child who cannot read can still choose
  const i = await ctx.promptEach(
    firstVisit ? 'hub.welcome' : 'hub.where',
    PLACES.map((pl, k) => ({ line: `hub.${pl.id}`, targets: [places[k]] })),
    choice,
  );
  leaving = true;
  if (chooser) {
    save.chooser = (save.chooser ?? 0) + 1;
    persist();
  }
  sfx.pop();
  places.forEach((b, idx) => idx !== i && b.classList.add('fade-out'));
  chimps.forEach((c) => c.setMood('joy'));
  await ctx.say(`hub.${PLACES[i].id}`);
  go(PLACES[i].scene);
}
