// The endings as families get them: the published game under a name that is not this machine's, a save
// from before the endings existed, ordinary taps, and no preview address. Also the pacing they promise.
//   node tools/recall-release.mjs [part of a case name ...]      (see recall-lib.mjs for the settings)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { dist, only, open, published, runAll, through } from './recall-lib.mjs';

const { player, problems, close } = await open();
const KEY = 'chimp-treehouse-v1';
const child = (id, name) => ({
  id, name, color: '#ffb92e', met: true, plays: { share: 3, sorry: 2 }, last: {}, feelings: [], plans: [],
  chimp: { name: `${name}’s chimp`, fur: '#3fb8af', costume: 'hero' }, spotted: [{ t: 5, habit: 'kind', shown: true }],
});
const old = (more) => ({ [KEY]: {
  v: 1, setup: true, profiles: [child('p1', 'Robin'), child('p2', 'Wren')], lockedUntil: 0, sessions: [], chooser: 0,
  settings: { minutes: 20, lock: true, mic: false, music: false, mirror: false, snow: false }, ...more,
} });
const real = (more, opts) => ({ at: published, save: old(more), ...opts });
const kept = (p) => p.page.evaluate((k) => ({ keys: Object.keys(localStorage), save: JSON.parse(localStorage.getItem(k)), history: window.__history }), KEY);
const go = (p, scene) => p.page.evaluate((s) => window.__game.go(s), scene);
/** Somebody is playing, with this much time left. */
const begin = (p, who, secs = 600) => p.page.evaluate(({ who, secs }) => {
  const g = window.__game, players = who === 'both' ? g.save.profiles : [g.save.profiles[who === 'p1' ? 0 : 1]];
  Object.assign(g.session, { players, startedAt: Date.now(), endsAt: Date.now() + secs * 1000, active: true, checkedIn: true, warned: false });
}, { who, secs });
/** Tap one thing until the game has gone where it leads. */
async function walk(p, sel, to) {
  for (let i = 0; i < 150; i++) {
    if ((await p.page.evaluate(() => window.__history)).includes(to)) return;
    const r = await p.page.locator(sel).first().boundingBox({ timeout: 300 }).catch(() => null);
    if (r) await p.page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
    await p.wait(120);
  }
  throw new Error(`could not get from ${await p.scene()} to ${to} by tapping ${sel}`);
}
async function enter(p, who) {
  assert.equal(await p.scene(), 'start');
  await walk(p, '[data-test="play"]', 'who');
  await walk(p, `[data-test="who-${who}"]`, 'checkin');
  await p.page.waitForSelector('[data-test$="-happy"]');
  for (const id of who === 'both' ? ['p1', 'p2'] : [who]) {
    const r = await p.page.locator(`[data-test="feel-${id}-happy"]`).boundingBox();
    await p.page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
  }
  await p.until('hub');
}
/** Nothing a grown-up set, and nothing the children did before, has been touched. */
function untouched(k) {
  assert.deepEqual(k.keys, [KEY], 'one save, the usual one');
  assert.deepEqual(k.save.profiles.map((q) => [q.name, q.chimp.name, q.spotted.length, q.plays.sorry, q.met]), [['Robin', 'Robin’s chimp', 1, 2, true], ['Wren', 'Wren’s chimp', 1, 2, true]]);
  assert.equal(k.save.setup, true);
  assert.deepEqual([k.save.settings.minutes, k.save.settings.lock, k.save.settings.music, k.save.settings.snow], [20, true, false, false]);
}
/** Quickly on to "Play us home". */
async function toBeats(p) {
  await p.wait(400);
  const { wish } = await p.state();
  await p.tap(wish === 'play' ? 'stick' : 'cushion');
  await p.wait(300);
  if ((await p.state()).open === 'true') await p.tap(wish);
  await p.phase('beats');
  await p.wait(1100);
}
const hand = (p, i) => p.page.locator(`[data-test="rc-hand-${i}"]`).isVisible();
/** Watch the ending's own clock until `done`, touching nothing (or whatever `each` does). */
async function watch(p, done, each) {
  const seen = [];
  for (const t0 = Date.now(); Date.now() - t0 < 60000;) {
    const s = await p.state();
    seen.push({ ...s, time: Number(s.time) });
    if (done(s, seen)) return seen;
    await each?.(s);
    await p.wait(35);
  }
  throw new Error('waited a minute');
}
const first = (seen, is) => seen.find(is)?.time;
const between = (n, lo, hi, what) => { assert(n >= lo && n <= hi, `${what}: ${n?.toFixed(2)}s, wanted ${lo} to ${hi}`); return n; };
/** How long the thoughts stay once both have been read out. */
async function thinking(p) {
  await p.page.waitForFunction(() => document.querySelector('[data-test=recall]')?.dataset.open === 'true');
  const seen = await watch(p, (s) => s.open === 'false');
  const heard = seen.filter((s) => s.line.startsWith('opt.')).at(-1).time;
  assert.equal(new Set(seen.map((s) => s.line).filter((l) => l.startsWith('opt.'))).size, 2, 'both were read out');
  return between(seen.at(-1).time - heard, 3.9, 4.8, 'time to choose');
}
async function rotation(p, scene, who, visits) {
  const out = [];
  for (let i = 0; i < visits; i++) {
    await begin(p, who);
    await go(p, scene);
    await p.page.waitForFunction(() => document.querySelector('[data-test=recall]')?.dataset.phase);
    const { version, host, wish, plan } = await p.state();
    out.push({ version, host, wish, plan });
    await go(p, 'hub');
  }
  return out;
}
const tally = (list, of) => { const n = {}; for (const x of list) n[of(x)] = (n[of(x)] ?? 0) + 1; return n; };
async function corners(p, who, chooser, half) {
  await p.page.evaluate((chooser) => {
    const g = window.__game;
    g.save.chooser = chooser;
    g.save.recall = { v: 1, show: 0, share: 0, later: 0, groups: Object.fromEntries(['p1', 'both'].map((id) => [id, { show: 1, share: 0, later: 0, card: 'show', from: 5, fresh: true }])) };
  }, chooser);
  await begin(p, who);
  await go(p, 'hub');
  await p.wait(950);
  const at = await p.page.evaluate(() => {
    const box = (e) => { const r = e.getBoundingClientRect(); return { id: e.dataset.test || e.className, l: r.left, t: r.top, r: r.right, b: r.bottom }; };
    return { mine: [...document.querySelectorAll('[data-test="home-card-open"], [data-test="later-open"]')].map(box),
      rest: [...document.querySelectorAll('.place, .minis, .party, .grown, [data-test^="chimp-"]')].map(box) };
  });
  assert.equal(at.mine.length, 2);
  for (const m of at.mine) {
    assert(m.r - m.l >= 120 && m.b - m.t >= 120, `${m.id} is big enough`);
    assert(m.l >= half[0] && m.r <= half[1], `${m.id} is on the chooser's half: ${JSON.stringify(m)}`);
    for (const o of [...at.rest, ...at.mine]) if (o.id !== m.id) {
      const gap = Math.max(o.l - m.r, m.l - o.r, o.t - m.b, m.t - o.b);
      assert(gap >= 19, `${m.id} is ${gap.toFixed(0)} from ${o.id}`);
    }
  }
}
const tapOn = async (p, id) => { const r = await p.page.locator(`[data-test="${id}"]`).boundingBox(); await p.page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); };

const cases = {
  'real game, together: the boat, the whole Show, its ending, home': ['?fast', async (p) => {
    await enter(p, 'both');
    await walk(p, '[data-test="place-island"]', 'island');
    await walk(p, '[data-test="tale-show"]', 'tale:show');
    await through(p, ['recall']);
    await p.page.waitForFunction(() => document.querySelector('[data-test=recall]')?.dataset.phase);
    assert.equal((await p.state()).version, 'A');
    assert.deepEqual(await p.page.locator('.banner span').allTextContents(), ['Robin', 'Wren'], 'their own names');
    await p.until('hub');
    const k = await kept(p);
    untouched(k);
    assert(!k.history.includes('disco'));
    assert.deepEqual(k.save.profiles.map((q) => [q.plays.show, q.tales.show.end]), [[1, 'shadow'], [1, 'shadow']]);
    assert.equal(k.save.littleShow.end, 'shadow');
    assert.deepEqual(Object.keys(k.save.recall.groups), ['both']);
    assert.deepEqual([k.save.recall.groups.both.show, k.save.recall.groups.both.card, k.save.recall.groups.both.fresh], [1, 'show', true]);
    assert.equal(await p.page.locator('[data-test="home-card-open"]').count(), 1);
    assert.equal(await p.page.locator('[data-test="later-open"]').count(), 0, 'not on the same day');
  }, real()],
  'real game, the second child alone: Share, its ending, home': ['?fast', async (p) => {
    await enter(p, 'p2');
    await walk(p, '[data-test="place-share"]', 'share');
    await through(p, ['recall-share']);
    await p.until('hub');
    const k = await kept(p);
    untouched(k);
    assert.deepEqual(k.save.profiles.map((q) => q.plays.share), [3, 4], 'only the child who played');
    assert.deepEqual(Object.keys(k.save.recall.groups), ['p2']);
    assert.equal(k.save.recall.groups.p2.share, 1);
    assert(!k.history.includes('disco'));
  }, real()],
  'published: the preview address does nothing': ['?recall=B&visit=2#recall-solo', async (p) => {
    assert.equal(await p.scene(), 'start');
    untouched(await kept(p));
    assert.equal((await kept(p)).save.recall, undefined);
    await begin(p, 'both');
    await go(p, 'recall');
    await p.page.waitForFunction(() => document.querySelector('[data-test=recall]')?.dataset.phase);
    const s = await p.state();
    assert.deepEqual([s.version, s.visit, s.host], ['A', '0', 'left'], 'the first visit, whatever the address says');
    assert.match(await p.page.evaluate(() => { try { window.__game.go('show'); return 'it opened'; } catch (e) { return e.message; } }), /No scene called show/);
  }, real()],
  'published: chimps that are asleep stay asleep': ['?recall=A#recall', async (p) => {
    assert.equal(await p.scene(), 'start');
    assert.equal(await p.page.locator('.goodnight').count(), 1);
    assert.equal(await p.page.locator('[data-test="play"]').count(), 0);
  }, real({ lockedUntil: Date.now() + 3600_000 })],
  'local, no preview address: still the real game': ['?recall=B', async (p) => {
    assert.equal(await p.scene(), 'start');
    untouched(await kept(p));
    await begin(p, 'p1'); await go(p, 'recall-share');
    await p.page.waitForFunction(() => document.querySelector('[data-test=recall]')?.dataset.phase);
    assert.equal((await p.state()).version, 'A');
    assert.deepEqual((await kept(p)).keys, [KEY]);
  }, { save: old() }],

  'Show: A A B B, sides swap, everything balanced': ['?fast', async (p) => {
    const all = await rotation(p, 'recall', 'both', 16);
    assert.equal(all.map((x) => x.version).join(''), 'AABBAABBAABBAABB');
    assert.equal(all.map((x) => x.host[0]).join(''), 'lr'.repeat(8));
    const A = all.filter((x) => x.version === 'A'), B = all.filter((x) => x.version === 'B');
    assert.notEqual(B[0].plan, B[0].wish, 'the first plan is a muddled one');
    assert.deepEqual(tally(A, (x) => `${x.host} ${x.wish}`), { 'left play': 2, 'right watch': 2, 'left watch': 2, 'right play': 2 });
    const mix = tally(B, (x) => `${x.host} ${x.wish} ${x.plan === x.wish}`);
    assert.equal(Object.keys(mix).length, 8, `every side, wish and kind of plan: ${JSON.stringify(mix)}`);
  }, real()],
  'Share: A A B B, sides swap, plans fair on both sides': ['?fast', async (p) => {
    const all = await rotation(p, 'recall-share', 'p1', 16);
    assert.equal(all.map((x) => x.version).join(''), 'AABBAABBAABBAABB');
    assert.equal(all.map((x) => x.host[0]).join(''), 'lr'.repeat(8));
    const B = all.filter((x) => x.version === 'B');
    assert.equal(B[0].plan, 'again');
    assert.deepEqual(tally(B, (x) => `${x.host} ${x.plan}`), { 'left again': 2, 'right fair': 2, 'left fair': 2, 'right again': 2 });
  }, real()],
  'each child, the pair and each game keep their own place': ['?fast', async (p) => {
    await rotation(p, 'recall', 'both', 3);
    const [one] = await rotation(p, 'recall', 'p1', 1);
    assert.deepEqual([one.version, one.host], ['A', 'left'], 'playing together has not used up a turn alone');
    await rotation(p, 'recall-share', 'both', 1);
    const [pair] = await rotation(p, 'recall', 'both', 1);
    assert.deepEqual([pair.version, pair.host], ['B', 'right']);
    await rotation(p, 'recall-later', 'p2', 1);
    const g = (await kept(p)).save.recall.groups;
    assert.deepEqual([g.both.show, g.both.share, g.p1.show, g.p1.share, g.p2.show, g.p2.later, g.both.later], [4, 1, 1, 0, 0, 1, 0]);
    assert.deepEqual([g.both.card, g.p1.card, g.p2.card], ['show', 'show', undefined]);
  }, real()],

  'Share with 50 seconds left: counted, then straight home': ['?fast', async (p) => {
    await begin(p, 'both'); await go(p, 'share');
    await through(p, ['hub', 'recall-share'], () => p.page.evaluate(() => { window.__game.session.endsAt = Date.now() + 50000; }));
    const k = await kept(p);
    assert(!k.history.includes('recall-share') && !k.history.includes('disco'));
    assert.deepEqual(k.save.profiles.map((q) => q.plays.share), [4, 4]);
    assert.deepEqual([k.save.recall.groups.both.share, k.save.recall.groups.both.card], [0, 'share'], 'the ending is still to come, the card is there');
    await p.page.evaluate(() => { window.__game.session.endsAt = Date.now() - 1; });
    await p.until('ending');
  }, real()],
  'Show with 50 seconds left: counted, then straight home': ['?fast', async (p) => {
    await begin(p, 'p2'); await go(p, 'tale:show');
    await through(p, ['hub', 'recall'], () => p.page.evaluate(() => { window.__game.session.endsAt = Date.now() + 50000; }));
    const k = await kept(p);
    assert(!k.history.includes('recall'));
    assert.deepEqual([k.save.profiles[1].plays.show, k.save.profiles[1].tales.show.end, k.save.littleShow.end], [1, 'shadow', 'shadow']);
  }, real()],
  // (55 seconds is enough; one more here for the time it takes to get there)
  'Share with 55 seconds left: there is room': ['?fast', async (p) => {
    await begin(p, 'p1'); await go(p, 'share');
    await through(p, ['hub', 'recall-share'], () => p.page.evaluate(() => { window.__game.session.endsAt = Date.now() + 56000; }));
    const k = await kept(p);
    assert(k.history.includes('recall-share')); assert.equal(k.save.profiles[0].plays.share, 4, 'counted before it starts');
  }, real()],
  'Show with 55 seconds left: there is room': ['?fast', async (p) => {
    await begin(p, 'both'); await go(p, 'tale:show');
    await through(p, ['hub', 'recall'], () => p.page.evaluate(() => { window.__game.session.endsAt = Date.now() + 56000; }));
    const k = await kept(p);
    assert(k.history.includes('recall')); assert.deepEqual(k.save.profiles.map((q) => q.plays.show), [1, 1], 'counted before it starts');
  }, real()],

  'treehouse: extras on the chooser’s half, clear of everything': ['', async (p) => {
    await corners(p, 'p1', 0, [0, 1280]);
    await corners(p, 'both', 0, [0, 640]);
    await corners(p, 'both', 1, [640, 1280]);
  }, real()],
  'treehouse: an unopened card waves, opens once settled, and passes no hat': ['', async (p) => {
    await corners(p, 'both', 0, [0, 640]);
    await go(p, 'hub'); await p.wait(350);
    await tapOn(p, 'home-card-open');
    await p.page.waitForSelector('[data-test="home-card-open"].nudge', { timeout: 4000 });
    assert.equal(await p.scene(), 'hub', 'too soon for a finger still tapping');
    await p.page.waitForSelector('[data-test="home-card-open"]:not(.nudge)');
    await tapOn(p, 'home-card-open');
    await p.until('recall-card');
    await p.wait(200);
    const k = await kept(p);
    assert.equal(k.save.recall.groups.both.fresh, undefined);
    assert.equal(k.save.recall.groups.p1.fresh, true, 'only for the players who looked');
    assert.equal(k.save.chooser, 0);
    await go(p, 'hub'); await p.wait(2600);
    assert.equal(await p.page.locator('[data-test="home-card-open"].nudge').count(), 0, 'seen, so it keeps still');
  }, real()],
  'treehouse: nothing opens over the time warning': ['', async (p) => {
    await corners(p, 'p1', 0, [0, 1280]);
    await begin(p, 'p1', 170); await go(p, 'hub');
    await p.wait(1600); await tapOn(p, 'later-open'); await p.wait(700);
    assert.equal(await p.scene(), 'hub');
    assert.match(await p.page.locator('#caption').textContent(), /getting low/);
    await p.wait(2200); await tapOn(p, 'later-open'); await p.until('recall-later');
  }, real(undefined, { speech: 3 })],
  'treehouse: once a place is chosen, an extra cannot take it over': ['', async (p) => {
    await corners(p, 'both', 0, [0, 640]);
    await p.wait(1500);
    const [a, b] = [await p.page.locator('[data-test="place-sorry"]').boundingBox(), await p.page.locator('[data-test="later-open"]').boundingBox()];
    await p.page.touchscreen.tap(a.x + 70, a.y + 60);
    for (let i = 0; i < 4; i++) await p.page.touchscreen.tap(b.x + 60, b.y + 60);
    await p.until('sorry');
    const k = await kept(p);
    assert(!k.history.includes('recall-later'));
    assert.equal(k.save.chooser, 1);
  }, real()],

  'help waits for a child who only looks': ['?recall=A&visit=0#recall-solo', async (p) => {
    const seen = await watch(p, (s) => s.phase !== 'pause');
    between(first(seen, (s) => s.line === 'help'), 5.9, 7, 'the question');
    between(seen.at(-1).time, 11.9, 13.5, 'Zig works it out');
  }],
  'help waits longer for a busy child, but not for ever': ['?recall=A&visit=0#recall-solo', async (p) => {
    let last = 0;
    const seen = await watch(p, (s) => s.phase !== 'pause', async () => { if (Date.now() - last > 900) { last = Date.now(); await p.tap('drum'); } });
    between(first(seen, (s) => s.line === 'help'), 9.5, 11, 'the question');
    between(seen.at(-1).time, 15.8, 17, 'Zig works it out');
  }],
  'Share: the same patience, and time to pass it back': ['?recall=A&visit=1#recall-share-solo', async (p) => {
    const seen = await watch(p, (s) => s.phase === 'return');
    const pause = first(seen, (s) => s.phase === 'pause');
    between(first(seen, (s) => s.line === 'help') - pause, 5.9, 7, 'the question');
    between(first(seen, (s) => s.phase === 'ask') - pause, 11.9, 13.5, 'Nib asks');
    between(seen.at(-1).time - first(seen, (s) => s.phase === 'back'), 7.9, 9.5, 'the wait before the friends pass it back');
  }],
  'quiet child, asked by Zig: four seconds after both choices': ['?recall=A&visit=0#recall', async (p) => { await p.wait(500); await p.tap('zig'); return thinking(p); }],
  'quiet child, plan under way: four seconds after both choices': ['?recall=B&visit=1#recall', thinking],
  'quiet child, something held out: four seconds after both choices': ['?recall=A&visit=1#recall', async (p) => { await p.wait(500); await p.tap('stick'); return thinking(p); }],

  'home beats: the second child is waited for, and counts': ['?recall=A&visit=0#recall', async (p) => {
    await toBeats(p);
    assert.deepEqual([await hand(p, 0), await hand(p, 1)], [true, true]);
    for (let i = 0; i < 7; i++) { await p.tap('left'); await p.wait(130); }
    let s = await p.state();
    assert.equal(s.beats, '0000', 'four each');
    assert.deepEqual([await hand(p, 0), await hand(p, 1)], [false, true], 'only the other hand is still up');
    await p.wait(2300);
    assert.equal((await p.state()).phase, 'beats');
    assert.equal(await hand(p, 1), true);
    await p.tap('right');
    await p.phase('echo'); s = await p.state();
    assert.equal(s.beats, '00001', 'the late beat is in the echo');
    const from = Number(s.time); await p.phase('land');
    return between(Number((await p.state()).time) - from, 0.8, 2.9, 'the echo');
  }],
  'home beats: the second child never comes': ['?recall=A&visit=1#recall', async (p) => {
    await toBeats(p);
    // mirrored, so the drummer is on the right
    for (let i = 0; i < 4; i++) { await p.tap('left'); await p.wait(130); }
    const from = Number((await p.state()).time);
    assert.deepEqual([await hand(p, 0), await hand(p, 1)], [true, false]);
    await p.phase('echo');
    return between(Number((await p.state()).time) - from, 3.5, 4.6, 'the wait');
  }],
  'home beats: eight of them still make a short echo': ['?recall=A&visit=0#recall', async (p) => {
    await toBeats(p);
    for (let i = 0; i < 10; i++) { await p.tap(i % 2 ? 'right' : 'left'); await p.wait(340); }
    await p.phase('echo'); const s = await p.state();
    assert.equal(s.beats, '01010101');
    await p.phase('land');
    return between(Number((await p.state()).time) - Number(s.time), 1.2, 3, 'the echo');
  }],
  'home beats: one child alone is not kept waiting': ['?recall=A&visit=0#recall-solo', async (p) => {
    await toBeats(p);
    for (let i = 0; i < 4; i++) { await p.tap('left'); await p.wait(130); }
    const from = Number((await p.state()).time);
    await p.phase('echo');
    return between(Number((await p.state()).time) - from, 0, 0.8, 'the wait');
  }],
  'Share: a cart big enough to tap, and the drum still a drum': ['?recall=A&visit=0#recall-share', async (p) => {
    await p.phase('pause'); await p.wait(700);
    const [cart, drum] = [await p.box('cart'), await p.box('drum')];
    assert(cart.w >= 120 && cart.h >= 120, JSON.stringify(cart));
    const under = (x, y) => p.page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.dataset.test, [x, y]);
    const x = cart.x + cart.w / 2;
    for (const y of [cart.y + 4, cart.y + 60, cart.y + cart.h - 4]) assert.equal(await under(x, y), 'rc-cart');
    for (const y of [drum.y + 6, drum.y + 70, drum.y + drum.h - 6]) assert.equal(await under(x, y), 'rc-drum');
    await p.page.touchscreen.tap(x, drum.y + drum.h - 6); assert.equal((await p.state()).phase, 'pause', 'low on the drum is still a drum beat');
    await p.page.touchscreen.tap(x, cart.y + cart.h - 6); assert.equal((await p.state()).phase, 'roll');
    await p.phase('bounce'); assert.equal((await p.state()).cart, 'guest');
  }],

  'no internet: every ending, the card and every voice': ['', async (p) => {
    await p.page.evaluate(() => navigator.serviceWorker.ready.then(() => {}));
    await p.page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await p.context.setOffline(true);
    await p.page.reload();
    await p.page.waitForFunction(() => window.__scene === 'start');
    untouched(await kept(p));
    const lost = await p.page.evaluate(async () => {
      const ids = (await (await fetch('audio/vo/index.json')).json()).filter((i) => i.startsWith('ls.')), bad = [];
      for (const i of ids) { const r = await fetch(`audio/vo/${i}.mp3`).catch(() => null); if (!r?.ok || (await r.arrayBuffer()).byteLength < 1000) bad.push(i); }
      return { n: ids.length, bad };
    });
    assert(lost.n >= 107, `${lost.n} voices`); assert.deepEqual(lost.bad, []);
    for (const scene of ['recall', 'recall-share', 'recall-later']) {
      await begin(p, 'both'); await go(p, scene);
      await p.page.waitForFunction(() => document.querySelector('[data-test=recall]')?.dataset.phase);
      await p.wait(600); assert.equal(await p.error(), null);
    }
    await go(p, 'recall-card'); await p.page.waitForSelector('[data-test="home-card-2"]'); assert.equal(await p.error(), null);
  }, real(undefined, { offline: true })],
};

/* ---------- the build itself ---------- */
let wrong = 0;
if (!only.length || only.includes('build')) {
  const js = fs.readdirSync(path.join(dist, 'assets')).filter((f) => f.endsWith('.js')), sw = fs.readFileSync(path.join(dist, 'sw.js'), 'utf8');
  const code = js.map((f) => fs.readFileSync(path.join(dist, 'assets', f), 'utf8')).join('\n');
  const ids = JSON.parse(fs.readFileSync(path.join(dist, 'audio/vo/index.json'), 'utf8'));
  const checks = {
    'no home network address': !/["'`](10|192\.168|172\.(1[6-9]|2\d|3[01]))(\.\d{1,3}){2,3}(:\d+)?["'`]/.test(code),
    'one script, no left-overs': js.length === 1 && sw.includes(js[0]),
    'every recorded voice is there, and kept for offline play': ids.every((i) => fs.existsSync(path.join(dist, 'audio/vo', `${i}.mp3`)) && sw.includes(`audio/vo/${i}.mp3`)),
    'nothing private went in': !fs.readdirSync(dist, { recursive: true }).some((f) => /\.env|voices(\.local)?\.json|astra|ledger/i.test(String(f))),
  };
  for (const [k, ok] of Object.entries(checks)) { console.log(`${ok ? 'PASS' : 'FAIL'} build: ${k}`); if (!ok) wrong++; }
}
const bad = await runAll(cases, player, { speech: 1.2 });
await close();
if (problems.length) console.log(`PROBLEMS\n${[...new Set(problems)].join('\n')}`);
process.exitCode = wrong || bad || problems.length ? 1 : 0;
