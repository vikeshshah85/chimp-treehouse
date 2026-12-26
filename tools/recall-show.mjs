// The Little Show ending, played at normal speed with every spoken line lasting two seconds.
// Many children at once: each case is its own page, a few at a time so the clock stays honest.
//   node tools/recall-show.mjs [part of a case name ...]
import assert from 'node:assert/strict';
import { gaps, idle, mash, open, runAll } from './recall-lib.mjs';

const { player, problems, close } = await open();
const KEY = 'little-show-recall-v1';
const A = (n, solo) => `?recall=A&visit=${n}#recall${solo ? '-solo' : ''}`;
const B = (n, solo) => A(n, solo).replace('=A', '=B');
/** Engaged play: a few seconds to look, then a move about a second after each chance. */
async function engaged(p, first, reply) {
  const t0 = Date.now();
  await p.wait(3000);
  await first();
  if (reply) await reply();
  await p.phase('jam');
  for (let i = 0; i < 5; i++) { await p.wait(450); await p.tap(i % 2 ? 'nib' : 'drum'); }
  const ending = (await p.phase('thanks'), (await p.state()).ending);
  await p.phase('beats');
  await p.wait(700);
  for (const s of ['left', 'right', 'left']) { await p.tap(s); await p.wait(280); }
  await p.until('hub');
  return { secs: (Date.now() - t0) / 1000, ending };
}
const within = (n, lo, hi, what) => assert(n >= lo && n <= hi, `${what} took ${n.toFixed(1)}s, wanted ${lo} to ${hi}`);
/** Two children, a muddled plan, and nobody touches it: the choices are read out, left alone, and not read again. */
async function unattended(p) {
  const heard = [];
  let over = false;
  const listening = (async () => { while (!over) { const { line } = await p.state(); if (line && line !== heard.at(-1)) heard.push(line); await p.wait(60); } })();
  let s;
  try { s = await idle(p); } finally { over = true; await listening; } // idle also checks that no line was cut short
  assert.deepEqual(heard.filter((l) => l.startsWith('opt.')).sort(), ['opt.play', 'opt.watch'], `each choice is read out once: ${heard}`);
  assert.equal(heard[heard.indexOf('ask') + 1], 'wish.play', `Zig asks, and Nib tells him: ${heard}`);
  within(s, 25, 48, 'watching');
  return s;
}

const cases = {
  'idle A solo': [A(0, 1), async (p) => { const s = await idle(p); within(s, 25, 45, 'watching'); return s; }],
  'idle A duo': [A(1), async (p) => { const s = await idle(p); within(s, 25, 48, 'watching'); return s; }],
  'idle B solo, muddled plan': [B(0, 1), async (p) => { const s = await idle(p); within(s, 25, 46, 'watching'); return s; }],
  'idle B duo, good plan': [B(1), async (p) => { const s = await idle(p); within(s, 18, 42, 'watching'); return s; }],
  'mash zig A': [A(0, 1), async (p) => { const s = await mash(p, 'zig'); within(s, 15, 45, 'mashing Zig'); return s; }],
  'mash zig A duo': [A(2), async (p) => { const s = await mash(p, 'zig'); within(s, 15, 48, 'mashing Zig'); return s; }],
  'mash drum A': [A(0, 1), async (p) => { const s = await mash(p, 'drum'); within(s, 15, 48, 'mashing the drum'); return s; }],
  'mash drum B': [B(0, 1), async (p) => { const s = await mash(p, 'drum'); within(s, 15, 48, 'mashing the drum'); return s; }],
  'mash nib A duo': [A(0), async (p) => { const s = await mash(p, 'nib'); within(s, 15, 48, 'mashing Nib'); return s; }],
  'mash nib B duo': [B(3), async (p) => { const s = await mash(p, 'nib'); within(s, 15, 48, 'mashing Nib'); return s; }],
  'mash cushion A, wrong': [A(0, 1), async (p) => { const s = await mash(p, 'cushion'); within(s, 15, 46, 'mashing the cushion'); return s; }],
  'engaged A solo asks': [A(0, 1), async (p) => {
    const r = await engaged(p, () => p.tap('nib'), async () => { await p.wait(1400); await p.tap('stick'); });
    within(r.secs, 16, 29, 'engaged'); assert.equal(r.ending, 'end.asked'); return r.secs;
  }],
  'engaged A solo right first time': [A(1, 1), async (p) => {
    const r = await engaged(p, () => p.tap('cushion'));
    assert.equal(r.ending, 'end.watch', 'no claim about asking or noticing'); within(r.secs, 15, 28, 'engaged'); return r.secs;
  }],
  'miss, then right': [A(0, 1), async (p) => {
    const r = await engaged(p, () => p.tap('cushion'), async () => { await p.phase('miss'); await p.phase('answer'); await p.wait(900); await p.tap('stick'); });
    assert.equal(r.ending, 'end.tried'); within(r.secs, 18, 32, 'with a miss'); return r.secs;
  }],
  'duo: the guest’s child decides': [A(0), async (p) => {
    const r = await engaged(p, () => p.tap('zig'), async () => {
      await p.wait(1600); assert.equal((await p.state()).open, 'true');
      for (let i = 0; i < 4; i++) { await p.tap('zig'); await p.tap('drum'); }
      assert.equal((await p.state()).open, 'true', 'the other child cannot choose it by tapping');
      await p.tap('watch'); assert.equal((await p.state()).wish, 'watch');
      await p.wait(1500); await p.tap('cushion');
    });
    assert.equal(r.ending, 'end.asked'); within(r.secs, 17, 31, 'duo'); return r.secs;
  }],
  'duo: an offer is a question': [A(1), async (p) => {
    const r = await engaged(p, () => p.tap('stick'), async () => { await p.wait(1000); assert.equal((await p.state()).phase, 'offer'); await p.tap('play'); });
    assert.equal(r.ending, 'end.told'); return r.secs;
  }],
  'B: stopped, then there is time to change it': [B(0, 1), async (p) => {
    const t0 = Date.now();
    await p.wait(2000); await p.tap('zig'); await p.phase('answer');
    await p.wait(2600); const s = await p.state();
    assert.equal(s.phase, 'answer', 'Zig waits for the child to act'); assert.equal(s.held, 'watch', 'still holding his own idea');
    await p.tap('stick'); await p.phase('thanks'); assert.equal((await p.state()).ending, 'end.asked'); await p.until('hub');
    return (Date.now() - t0) / 1000;
  }],
  'B duo: a good plan is stopped, Nib says yes': [B(1), async (p) => {
    await p.wait(1800); await p.tap('zig'); await p.wait(1300); await p.tap('watch');
    await p.phase('thanks'); assert.equal((await p.state()).ending, 'end.yes');
  }],
  'B: a good plan is left alone': [B(1, 1), async (p) => { await p.phase('thanks'); assert.equal((await p.state()).ending, 'end.plan'); }],
  'B duo: thoughts come while Zig is not looking': [B(0), async (p) => {
    await p.wait(4300); let s = await p.state(); assert.equal(s.phase, 'plan'); assert.equal(s.open, 'true');
    await p.tap('play'); s = await p.state(); assert.equal(s.phase, 'answer'); assert.equal(s.held, 'watch');
    await p.wait(1200); await p.tap('drum'); await p.phase('thanks'); assert.equal((await p.state()).ending, 'end.told');
  }],
  'idle B duo, muddled plan': [B(0), unattended, { synthetic: true }],
  'idle B duo, muddled plan, recorded voices': [B(0), unattended],
  'B duo: the guest’s child can still choose when Zig asks by himself': [B(0), async (p) => {
    await p.phase('muddle'); await p.phase('ask'); assert.equal((await p.state()).open, 'false');
    await p.wait(300); await p.tap('nib'); assert.equal((await p.state()).open, 'true');
    await p.wait(7500); assert.equal((await p.state()).open, 'true', 'with time to think');
    await p.tap('watch'); const s = await p.state(); assert.deepEqual([s.phase, s.wish], ['answer', 'watch']);
    // Nib is on the cushion already, so nobody has to wait for it to be handed over
    await p.phase('join'); const waited = Number((await p.state()).time) - Number(s.time); assert(waited < 4, `joined after ${waited}s`);
    await p.phase('thanks'); assert.equal((await p.state()).ending, 'end.plan');
    assert.deepEqual(await p.cuts(), []);
  }, { synthetic: true }],
  'B duo: tapping Zig while he asks by himself opens the choice too': [B(0), async (p) => {
    await p.phase('muddle'); await p.phase('ask'); await p.wait(300); await p.tap('zig');
    assert.equal((await p.state()).open, 'true'); await p.wait(2500); await p.tap('play'); assert.equal((await p.state()).phase, 'answer');
  }],
  'B duo: asking on purpose in the muddle reads the choices again': [B(0), async (p) => {
    await p.phase('muddle'); await p.wait(400); await p.tap('zig');
    let s = await p.state(); assert.deepEqual([s.phase, s.open], ['ask', 'true']);
    await p.wait(8500); s = await p.state(); assert.deepEqual([s.phase, s.open], ['ask', 'true'], 'with time to think');
    await p.tap('watch'); assert.equal((await p.state()).wish, 'watch');
    await p.phase('thanks'); assert.equal((await p.state()).ending, 'end.yes');
  }, { synthetic: true }],
  'B duo: Nib can change their mind after answering by themselves': [B(0), async (p) => {
    await p.phase('muddle'); await p.phase('answer'); assert.equal((await p.state()).wish, 'play');
    await p.wait(900); await p.tap('nib'); assert.equal((await p.state()).open, 'true');
    await p.wait(2500); await p.tap('watch'); const s = await p.state(); assert.deepEqual([s.phase, s.wish], ['answer', 'watch']);
  }],
  'Zig finishes his question before Nib answers': [B(0, 1), async (p) => {
    await p.wait(1800); await p.tap('zig');
    const heard = [];
    for (let i = 0; i < 90; i++) { const s = await p.state(); if (heard.at(-1) !== s.line) heard.push(s.line); if (s.line === 'wish.play') break; await p.wait(70); }
    assert.deepEqual(heard.filter(Boolean), ['oops', 'ask', 'wish.play']);
    assert.deepEqual((await p.cuts()).filter((l) => !l.startsWith('I know')), []);
  }],
  'nobody waits long, A': [A(0), async (p) => {
    const g = await gaps(p, (side, s) => (side ? (s.phase === 'beats' ? 'right' : s.open === 'true' ? 'play' : 'nib') : s.phase === 'beats' ? 'left' : s.phase === 'answer' ? (s.wish === 'play' ? 'stick' : 'cushion') : s.phase === 'jam' ? 'drum' : 'zig'));
    assert(g.host < 10 && g.guest < 10, JSON.stringify(g)); console.log(`     longest gap, Show A: host ${g.host.toFixed(1)}s, guest ${g.guest.toFixed(1)}s`);
  }],
  'both hands at once': [A(0), async (p) => {
    const [a, b] = [await p.box('stick'), await p.box('nib')], cdp = await p.context.newCDPSession(p.page);
    const mid = (r, id) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2, id });
    await p.wait(1500);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [mid(a, 1), mid(b, 2)] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await p.wait(300); assert.equal((await p.state()).open, 'true'); await p.phase('thanks'); assert.equal(await p.error(), null);
  }],
  'tapping on through the landing opens nothing': [A(1), async (p) => {
    await p.phase('beats');
    const t0 = Date.now();
    while (Date.now() - t0 < 15000) { await p.page.touchscreen.tap(430 + ((Date.now() - t0) % 400), 430); await p.wait(210); }
    assert.equal(await p.scene(), 'recall', 'they rest until the tapping stops');
    await p.until('hub'); await p.wait(500); await p.page.touchscreen.tap(430, 430); await p.wait(1500); assert.equal(await p.scene(), 'hub');
  }],
  'damaged save': ['?recall=A#recall-solo', async (p) => {
    const read = () => p.page.evaluate(() => window.__game.save.recall.groups.p1);
    assert.deepEqual([(await read()).show, (await read()).share, (await read()).card], [1, 0, 'show']);
    assert.equal((await p.state()).phase, 'pause');
  }, { save: { [KEY]: { v: 1, profiles: [{}, {}], recall: { v: 1, show: -4.5, share: 'x', card: '<b>', from: null, groups: { p2: 'x', both: { show: '9' } } } } } }],
  'save from the first preview': ['?recall=A#recall-solo', async (p) => {
    assert.equal(await p.page.evaluate(() => window.__game.save.recall.groups.p1.show), 4); assert.equal((await p.state()).host, 'right');
  }, { save: { [KEY]: { v: 1, profiles: [{}, {}], recall: 3 } } }],
  'old game untouched': ['#story', async (p) => {
    assert.equal(await p.page.evaluate(() => window.__scene), 'tale:show');
    const s = await p.page.evaluate(() => ({ m5: !!localStorage.getItem('little-show-preview-v1'), trial: localStorage.getItem('little-show-recall-v1'), real: localStorage.getItem('chimp-treehouse-v1') }));
    assert.equal(s.trial, null); assert.equal(s.real, '{"mine":1}');
  }, { save: { 'chimp-treehouse-v1': '{"mine":1}' } }],
};

const bad = await runAll(cases, player, { speech: 2 });
await close();
if (problems.length) console.log(`PROBLEMS\n${[...new Set(problems)].join('\n')}`);
process.exitCode = bad || problems.length ? 1 : 0;
