// The Share ending, the later situation, the treehouse extras, and the way in from both full games.
// Normal speed, every spoken line lasting two seconds, except the full games, which use ?fast to get there.
//   node tools/recall-share.mjs [part of a case name ...]
import assert from 'node:assert/strict';
import { gaps, idle, mash, open, runAll, through } from './recall-lib.mjs';

const { player, problems, close } = await open();
const KEY = 'little-show-recall-v1';
const S = (v, n, solo) => `?recall=${v}&visit=${n}#recall-share${solo ? '-solo' : ''}`;
const L = (n, solo) => `?recall=A&visit=${n}#recall-later${solo ? '-solo' : ''}`;
const within = (n, lo, hi, what) => assert(n >= lo && n <= hi, `${what} took ${n.toFixed(1)}s, wanted ${lo} to ${hi}`);
const timed = (run, lo, hi, what) => async (p) => { const s = await run(p); within(s, lo, hi, what); return s; };
const beatsHome = async (p) => {
  await p.phase('beats'); await p.wait(700);
  for (const s of ['left', 'right', 'right']) { await p.tap(s); await p.wait(260); }
  await p.until('hub');
};

const memory = (p) => p.page.evaluate(() => ({ history: window.__history, plays: window.__game.save.profiles.map((q) => q.plays), tales: window.__game.save.profiles.map((q) => q.tales?.show?.end), kept: window.__game.save.littleShow?.end, seen: !!window.__sawCard }));
const watchCard = (p) => p.page.evaluate(() => new MutationObserver(() => { if (document.querySelector('[data-test="mission"]')) window.__sawCard = true; }).observe(document.body, { subtree: true, childList: true }));

const cases = {
  'full Little Show into its ending, duo': ['?recall=A&fast#story', async (p) => {
    await watchCard(p); await through(p, ['recall']); const m = await memory(p);
    assert.deepEqual(m.plays.map((x) => x.show), [1, 1], 'counted once'); assert.deepEqual(m.tales, ['shadow', 'shadow']); assert.equal(m.kept, 'shadow'); assert.equal(m.seen, false);
    await p.until('hub'); const after = await memory(p); assert(!after.history.includes('disco')); assert.deepEqual(after.plays.map((x) => x.show), [1, 1]);
  }],
  'full Share into its ending, duo': ['?recall=B&fast#share', async (p) => {
    await watchCard(p); await through(p, ['recall-share']); const m = await memory(p);
    assert.deepEqual(m.plays.map((x) => x.share), [1, 1]); assert.equal(m.seen, false); await p.until('hub'); assert(!(await memory(p)).history.includes('disco'));
  }],
  'baseline Little Show unchanged': ['?fast#story-solo', async (p) => {
    await watchCard(p); await through(p, ['disco']); const m = await memory(p); assert.equal(m.seen, true); assert.equal(m.plays[0].show, 1);
    await p.page.waitForFunction(() => window.__scene === 'hub'); assert.equal(await p.page.locator('[data-test="home-card-open"]').count(), 0);
  }],
  'baseline Share unchanged': ['?fast#share-solo', async (p) => { await watchCard(p); await through(p, ['disco']); const m = await memory(p); assert.equal(m.seen, true); assert.equal(m.plays[0].share, 1); }],

  // 12 seconds before Nib asks, 7.5 before the cart goes over, 8 before it comes back
  'idle A solo': [S('A', 0, 1), timed(idle, 40, 52, 'watching')],
  'idle A duo': [S('A', 1), timed(idle, 40, 53, 'watching')],
  'idle B, another go': [S('B', 0), timed(idle, 40, 53, 'watching')],
  'idle B, a fair plan': [S('B', 1, 1), timed(idle, 20, 42, 'watching')],
  'mash drum A': [S('A', 0, 1), timed((p) => mash(p, 'drum'), 15, 48, 'mashing')],
  'mash drum B': [S('B', 0), timed((p) => mash(p, 'drum'), 15, 48, 'mashing')],
  'mash zig A': [S('A', 0), timed((p) => mash(p, 'zig'), 15, 46, 'mashing')],
  'mash nib A': [S('A', 0), timed((p) => mash(p, 'nib'), 15, 46, 'mashing')],
  'mash nib B, fair': [S('B', 2), timed((p) => mash(p, 'nib'), 15, 48, 'mashing')],
  'mash nib B': [S('B', 3), timed((p) => mash(p, 'nib'), 15, 48, 'mashing')],
  'mash cart B': [S('B', 1), timed((p) => mash(p, 'cart'), 15, 42, 'mashing')],
  'engaged A: stops, looks, passes it on, gets it back': [S('A', 0), async (p) => {
    const t0 = Date.now();
    for (let i = 0; i < 6; i++) { await p.wait(450); await p.tap('drum'); }
    await p.phase('pause'); await p.wait(1800); await p.tap('zig'); await p.wait(1500); await p.tap('cart');
    await p.phase('bounce'); for (let i = 0; i < 5; i++) { await p.wait(560); await p.tap(i % 2 ? 'zig' : 'nib'); }
    await p.phase('back'); await p.wait(1300); await p.tap('cart');
    await p.phase('thanks'); assert.equal((await p.state()).ending, 'sh.end.both');
    await beatsHome(p); const s = (Date.now() - t0) / 1000; within(s, 18, 30, 'engaged'); return s;
  }],
  'A: a push across counts': [S('A', 1), async (p) => {
    await p.phase('pause'); await p.wait(500);
    const r = await p.box('drum'), cdp = await p.context.newCDPSession(p.page), y = r.y + r.h / 2, x = r.x + r.w / 2;
    const at = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    await at('touchStart', x); for (let i = 1; i <= 6; i++) { await at('touchMove', x - i * 25); await p.wait(25); } await at('touchEnd');
    await p.wait(60); assert.equal((await p.state()).phase, 'roll', 'mirrored, so across is to the left');
  }],
  'A: playing on is allowed, and Nib is still waiting': [S('A', 0, 1), async (p) => {
    await p.phase('pause'); for (let i = 0; i < 5; i++) { await p.tap('drum'); await p.wait(200); }
    const s = await p.state(); assert.equal(s.phase, 'pause'); assert.equal(s.extra, '5'); assert.equal(s.cart, 'host');
  }],
  'B: a fair plan can be left alone, with no praise for it': [S('B', 1, 1), async (p) => { await p.phase('thanks'); assert.equal((await p.state()).ending, 'sh.end.none'); }],
  'B: stopped before the second go': [S('B', 0, 1), async (p) => {
    await p.phase('plan'); await p.wait(1500); await p.tap('zig'); assert.equal((await p.state()).phase, 'ask'); await p.wait(2200); assert.equal((await p.state()).phase, 'ask', 'there is time to act');
    await p.tap('drum'); await p.phase('thanks'); assert.equal((await p.state()).ending, 'sh.end.one'); assert.equal((await p.state()).extra, '0');
  }],
  'nobody waits long, Share A': [S('A', 0), async (p) => {
    const g = await gaps(p, (side, s) => (side ? (s.phase === 'beats' ? 'right' : s.phase === 'back' ? 'cart' : 'nib') : s.phase === 'beats' ? 'left' : s.phase === 'ask' ? 'cart' : s.phase === 'first' ? 'drum' : 'zig'));
    assert(g.host < 10 && g.guest < 10, JSON.stringify(g)); console.log(`     longest gap, Share A: host ${g.host.toFixed(1)}s, guest ${g.guest.toFixed(1)}s`);
  }],

  'later, idle': [L(0, 1), timed(idle, 14, 32, 'watching')],
  'later, mash dot when it is not wanted': [L(1), timed((p) => mash(p, 'dot'), 12, 36, 'mashing')],
  'later, mash the pool': [L(0, 1), timed((p) => mash(p, 'pool'), 12, 36, 'mashing')],
  'later, mash nib': [L(1), timed((p) => mash(p, 'nib'), 12, 36, 'mashing')],
  'later, cold: room under the leaf': [L(0, 1), async (p) => { await p.wait(2500); await p.tap('dot'); await p.phase('jam'); const s = await p.state(); assert.equal(s.ending, 'right'); assert.equal(s.misses, '0'); await p.until('hub'); }],
  'later, duo: the other child decides': [L(0), async (p) => {
    await p.wait(1500); await p.tap('puddle'); assert.equal((await p.state()).mind, 'splash'); await p.wait(700); await p.tap('dot'); await p.phase('miss'); await p.phase('pause');
    await p.tap('pool'); await p.phase('jam'); assert.equal((await p.state()).ending, 'tried');
  }],
  'later says no lesson': [L(3), async (p) => {
    const heard = new Set();
    while ((await p.scene()) === 'recall-later') { heard.add((await p.state()).line); await p.wait(120); }
    for (const l of heard) assert(!l || l.startsWith('rain.'), l);
  }],

  'treehouse: card at once, weather only another day': ['?recall=A#recall-solo', async (p) => {
    const count = (id) => p.page.locator(`[data-test="${id}"]`).count();
    await p.page.evaluate(() => window.__game.go('hub')); await p.wait(300);
    assert.equal(await count('home-card-open'), 1); assert.equal(await count('later-open'), 0);
    await p.page.locator('[data-test="home-card-open"]').tap(); await p.wait(200); assert.equal(await p.scene(), 'hub', 'not for a finger still tapping');
    await p.wait(1700); await p.page.locator('[data-test="home-card-open"]').tap(); await p.until('recall-card');
    await p.wait(600); await p.page.locator('[data-test="home-card-2"]').tap(); await p.wait(300); await p.page.locator('[data-test="tick"]').tap(); await p.until('hub');
    await p.page.reload(); await p.page.waitForFunction(() => window.__scene); await p.page.evaluate(() => { window.__game.save.recall.groups.p1.from = 1000; window.__game.go('hub'); });
    await p.wait(1900); await p.page.locator('[data-test="later-open"]').tap(); await p.until('recall-later');
  }],
  'time runs out': [S('A', 0), async (p) => { await p.wait(1500); await p.page.evaluate(() => { window.__game.session.endsAt = Date.now() - 1; }); await p.until('ending'); }],
  'the two minute warning is heard': [S('A', 0), async (p) => {
    await p.wait(800); await p.page.evaluate(() => { window.__game.session.endsAt = Date.now() + 100000; }); await p.wait(400);
    assert.match(await p.page.locator('#caption').textContent(), /getting low/); await p.tap('drum'); await p.wait(300); assert.match(await p.page.locator('#caption').textContent(), /getting low/);
    await p.phase('beats');
  }],
  // (what the real game does have is in recall-release.mjs)
  'the real game never touches the preview’s save': ['?recall=A', async (p) => {
    assert.equal(await p.scene(), 'start'); assert.equal(await p.page.evaluate((k) => localStorage.getItem(k), KEY), null); assert.equal(await p.page.locator('[data-test="home-card-open"]').count(), 0);
  }],
};
const bad = await runAll(cases, player, { speech: 2 });
await close();
if (problems.length) console.log(`PROBLEMS\n${[...new Set(problems)].join('\n')}`);
process.exitCode = bad || problems.length ? 1 : 0;
