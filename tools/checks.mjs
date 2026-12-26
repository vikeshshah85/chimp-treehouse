// Focused checks that the play-through does not cover. Needs `npm run preview` running.
import { chromium } from 'playwright';
import fs from 'node:fs';
const base = process.env.GAME_URL || 'http://localhost:4173/';
const shots = process.env.SHOT_DIR || 'shots';
const exe = process.env.CHROME_BIN || `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-linux64/chrome-headless-shell`;
const browser = await chromium.launch(fs.existsSync(exe) ? { executablePath: exe } : {});
const results = [];
const ok = (name, pass, extra = '') => { const line = `${pass ? 'PASS' : 'FAIL'}  ${name} ${extra}`; results.push(line); console.log(line); if (!pass) process.exitCode = 1; };

async function open(fast, setup) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true, serviceWorkers: 'block' });
  const page = await context.newPage();
  page.on('pageerror', (e) => ok('no page errors', false, e.message));
  // count every recording that is played, so a check can tell when a line was said again
  await page.addInitScript(() => {
    window.__plays = [];
    const Real = window.Audio;
    window.Audio = function (src) { window.__plays.push(String(src)); return new Real(src); };
  });
  await page.goto(base + (fast ? '?fast' : ''));
  await page.waitForFunction(() => window.__scene === 'start');
  await page.evaluate((setup) => {
    const g = window.__game;
    const names = ['Finley', 'Poppy'];
    g.save.setup = true;
    g.save.profiles[0].name = names[0]; g.save.profiles[1].name = names[1];
    g.save.profiles.forEach((p) => (p.met = true));
    if (setup.locked) g.save.lockedUntil = Date.now() + 3600_000;
    if (setup.chooser != null) g.save.chooser = setup.chooser;
    // when each habit was last played, as a number of days ago for each child
    if (setup.last) g.save.profiles.forEach((p, i) => (p.last = Object.fromEntries(Object.entries(setup.last[i] ?? {}).map(([k, days]) => [k, Date.now() - days * 86400000]))));
    g.persist();
    if (setup.scene) {
      const players = setup.duo ? g.save.profiles : [g.save.profiles[0]];
      Object.assign(g.session, { players, startedAt: Date.now(), endsAt: Date.now() + 600000, active: true, checkedIn: true });
    }
    g.go(setup.scene ?? 'start');
  }, setup);
  const cdp = await context.newCDPSession(page);
  const centre = async (sel) => {
    const b = await page.locator(sel).first().boundingBox();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p.x, y: p.y, id: i })) });
  return { page, centre, touch, close: () => context.close() };
}
const tap = async (t, sel) => { const c = await t.centre(sel); await t.page.touchscreen.tap(c.x, c.y); };

async function playSmile(t, watch) {
  const { page } = t;
  let done = false, pics = null, grey0 = null, mirror = false;
  for (let i = 0; i < 1200 && !done; i++) {
    const has = async (s) => (await page.locator(s).count()) > 0;
    grey0 ??= await page.evaluate(() => { const g = document.querySelector('.morning-grey'); return g ? Number(getComputedStyle(g).opacity) : null; });
    if (watch && !mirror) mirror = await has('[data-test="mirror"] video');
    if (await has('[data-test="tick"]')) done = true;
    else if (await has('[data-test^="stop-"]:not(.hit)')) await tap(t, '[data-test^="stop-"]:not(.hit)');
    else if (await has('.hug-ring')) await tap(t, '[data-test="chimp-p1"]');
    else if (await has('[data-test="card-think"]:not(.dim):not(.chosen)')) await tap(t, '[data-test="card-think"]');
    else if (await has('[data-test^="thought-"].nudge')) {
      pics ??= await page.evaluate(() => [...document.querySelectorAll('[data-test^="thought-"] img')].map((im) => im.getAttribute('src')));
      await tap(t, '[data-test^="thought-"].nudge');
    }
    await page.waitForTimeout(watch ? 15 : 40);
  }
  const grey1 = await page.evaluate(() => Number(document.querySelector('.morning-grey').style.opacity));
  return { done, pics, grey0, grey1, mirror };
}

// Plays the whole Moon Buggy story once and checks both sides, both endings and the hill (sections Y and Z).
async function buggy([duo, plays, pick]) {
  const t = await open(true, { scene: 'start', duo });
  const { page } = t;
  await page.evaluate(({ duo, plays }) => {
    const g = window.__game;
    g.save.profiles.forEach((p) => (p.plays.buggy = plays));
    window.__log = [];
    window.__ears = [];
    let last = '';
    new MutationObserver((ms) => ms.forEach((m) => {
      m.addedNodes.forEach((n) => {
        if (n.classList?.contains('say-cue')) { const r = n.getBoundingClientRect(); window.__log.push(`cue:${n.querySelector('b').textContent}`); if (r.left < 0 || r.right > 1280) window.__log.push('CUE OFF SCREEN'); }
        if (n.classList?.contains('ear')) window.__ears.push(parseFloat(n.style.left) < 570 ? 'left' : 'right');
        if (n.dataset?.test === 'push') window.__pushSide = parseFloat(n.style.left) < 565 ? 'left' : 'right';
      });
      if (m.type === 'attributes' && m.target.classList?.contains('broken')) window.__wheel = true;
    })).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    Object.assign(g.session, { players: duo ? g.save.profiles : [g.save.profiles[0]], startedAt: Date.now(), endsAt: Date.now() + 600000, active: true, checkedIn: true });
    g.go('tale:buggy');
  }, { duo, plays });
  const has = async (s) => (await page.locator(s).count()) > 0;
  const hit = (s) => tap(t, s).catch(() => {});
  let done = false, alone = null, stops = 0, drove = new Set(), chooser = null, side = null;
  const started = Date.now();
  while (!done && Date.now() - started < 60000) {
    if (await has('[data-test="tick"]')) { done = true; break; }
    if (await has('[data-test^="stop-"]:not(.hit)')) { stops = Math.max(stops, await page.locator('[data-test^="stop-"]').count()); await hit('[data-test^="stop-"]:not(.hit)'); }
    else if (await has('[data-test="ear"]:not(.heard)')) await hit('[data-test="ear"]:not(.heard)');
    else if (await has('.hug-ring')) { for (const c of await page.locator('.creature').all()) { const b = await c.boundingBox().catch(() => null); if (b) await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height * 0.6); } }
    else if (await has(`[data-test="card-${pick}"]:not(.dim)`)) {
      chooser ??= await page.evaluate(() => { const b = document.querySelector('.cards').getBoundingClientRect(); return b.left + b.width / 2 < 600 ? 'left' : b.left + b.width / 2 > 680 ? 'right' : 'middle'; }).catch(() => null);
      const broke = await page.evaluate(() => !!window.__wheel);
      // (after two unhelpful picks the game leaves that card out)
      await hit(`[data-test="card-${broke || !(await has('[data-test="card-pull"]:not(.dim)')) ? pick : 'pull'}"]:not(.dim)`);
    } else if (await has('[data-test^="go-"]')) { drove.add(await page.locator('[data-test^="go-"]').first().getAttribute('data-test').catch(() => '')); await hit('[data-test^="go-"]'); }
    else if (await has('[data-test="seat-work"]')) await hit('[data-test="seat-work"]');
    else if (await has('[data-test="push"]')) {
      side = await page.evaluate(() => window.__pushSide);
      if (duo && alone === null) {
        // pushing with nobody holding the ramp gets nowhere
        const at = () => page.evaluate(() => document.querySelector('.buggy').offsetLeft);
        await page.waitForTimeout(150);
        const a = await at();
        for (let i = 0; i < 4; i++) { await hit('[data-test="push"]'); await page.waitForTimeout(60); }
        alone = Math.abs((await at()) - a);
      }
      if (duo) await hit('[data-test="hold"]');
      await hit('[data-test="push"]');
    } else if (await has('.buggy.tappable:not(.settled)')) await hit('.buggy');
    await page.waitForTimeout(30);
  }
  const end = await page.evaluate(() => ({ log: window.__log.join('|'), ears: window.__ears, wheel: !!window.__wheel, hat: !!document.querySelector('.seat-hat'), p: window.__game.save.profiles.map((p) => ({ n: p.plays.buggy, end: p.tales?.buggy?.end })), err: window.__sceneError }));
  const who = `${duo ? 'two players' : 'one player'}, play ${plays + 1}, ${pick}`;
  ok(`moon buggy, ${who}: plays to the end, and the ending is remembered`, done && !end.err && end.p[0].end === pick && end.p[0].n === plays + 1 && (!duo || end.p[1].end === pick), `(${JSON.stringify(end)})`);
  ok(`moon buggy, ${who}: both creatures are heard, one on each side`, end.ears.length === 2 && new Set(end.ears).size === 2 && stops === (duo ? 2 : 1), `(${end.ears}, ${stops})`);
  ok(`moon buggy, ${who}: pulling harder breaks the wheel, and then there is another choice`, end.wheel);
  ok(`moon buggy, ${who}: the words to say are on the screen, once`, !/OFF/.test(end.log) && end.log.split('cue:').length === 2, `(${end.log})`);
  ok(`moon buggy, ${who}: ${pick === 'turns' ? 'every child gets a drive' : 'the seat ends up on a head'}`, pick === 'turns' ? drove.size === (duo ? 2 : 1) : end.hat, `(${[...drove]}, ${end.hat})`);
  if (duo) {
    ok(`moon buggy, ${who}: a push with nobody holding does nothing; together it goes up`, alone < 3, `(${alone})`);
    ok(`moon buggy, ${who}: the jobs change sides from one play to the next`, side === (plays % 2 ? 'right' : 'left') && chooser === (Math.floor(plays / 2) % 2 ? 'right' : 'left'), `(push ${side}, choose ${chooser})`);
  }
  await t.close();
}

// ---- A. grown-ups: locked screen, gate, "I spotted", wake, celebration ----
{
  const t = await open(true, { locked: true });
  const { page } = t;
  ok('locked screen shows sleeping chimps', await page.locator('.goodnight').count() === 1);
  const lock = await t.centre('[data-test="grown"]');
  await t.touch('touchStart', [lock]);
  await page.waitForSelector('.gate');
  await t.touch('touchEnd', []);
  await tap(t, '[data-test="gate-right"]');
  await page.waitForFunction(() => window.__scene === 'grownups');
  await page.getByRole('button', { name: 'Said sorry' }).first().click();
  await page.getByRole('button', { name: 'Wake the chimps' }).click();
  await page.screenshot({ path: shots + '/check-grownups.png' });
  await page.locator('.gu').evaluate((el) => (el.scrollTop = 520));
  await page.screenshot({ path: shots + '/check-grownups2.png' });
  await page.click('[data-test="gu-close"]');
  await page.waitForFunction(() => window.__scene === 'start');
  ok('chimps woken by grown-up', await page.locator('[data-test="play"]').count() === 1);
  await tap(t, '[data-test="play"]');
  await page.waitForFunction(() => window.__scene === 'who');
  await page.waitForTimeout(600);
  await tap(t, '[data-test="who-p1"]');
  await page.waitForFunction(() => window.__scene === 'checkin');
  await page.waitForTimeout(600);
  await tap(t, '[data-test="feel-p1-happy"]');
  await page.waitForFunction(() => window.__scene === 'hub', null, { timeout: 15000 });
  const s = await page.evaluate(() => window.__game.save.profiles[0]);
  ok('spotted habit was celebrated', s.spotted[0]?.shown === true);
  ok('feeling was logged', s.feelings.at(-1)?.f === 'happy');
  ok('a flower grew by the treehouse', await page.locator('.flower').count() === 1);
  await t.close();
}

// ---- B. two children touching at the same moment (ending scene) ----
{
  const t = await open(true, { scene: 'ending', duo: true });
  const { page } = t;
  await page.waitForSelector('[data-test="chimp-p1"].nudge', { timeout: 15000 });
  const c1 = await t.centre('[data-test="chimp-p1"]');
  const c2 = await t.centre('[data-test="chimp-p2"]');
  for (let i = 0; i < 6; i++) { await t.touch('touchStart', [c1, c2]); await t.touch('touchEnd', []); await page.waitForTimeout(60); }
  await page.waitForSelector('[data-test="stop-p1"]', { timeout: 15000 });
  await page.waitForTimeout(600);
  const h1 = await t.centre('[data-test="stop-p1"]');
  const h2 = await t.centre('[data-test="stop-p2"]');
  await t.touch('touchStart', [h1, h2]);
  await t.touch('touchEnd', []);
  await page.waitForSelector('.hug-ring', { timeout: 15000 });
  ok('both stop hands answered one two-finger touch', true);
  await page.waitForTimeout(300);
  await t.touch('touchStart', [c1, c2]);
  await t.touch('touchEnd', []);
  await page.waitForSelector('.card', { timeout: 15000 });
  ok('both hugs answered one two-finger touch', true);
  await t.close();
}

// ---- C. a real press-and-hold hug at normal speed, and sending the sorry heart ----
{
  const t = await open(false, { scene: 'kind', duo: false });
  const { page } = t;
  await page.waitForSelector('[data-test="stop-p1"]', { timeout: 60000 });
  await page.waitForTimeout(700);
  await tap(t, '[data-test="stop-p1"]');
  await page.waitForSelector('.hug-ring', { timeout: 20000 });
  const c = await t.centre('[data-test="chimp-p1"]');
  const t0 = Date.now();
  await t.touch('touchStart', [c]);
  await page.waitForSelector('.hug-ring', { state: 'detached', timeout: 8000 });
  const held = Date.now() - t0;
  await t.touch('touchEnd', []);
  ok('press-and-hold hug completes', held > 1000 && held < 3500, `(${held} ms)`);
  await page.screenshot({ path: shots + '/check-hug-done.png' });
  await t.close();
}
{
  const t = await open(true, { scene: 'sorry', duo: true });
  const { page } = t;
  // play forward to the heart
  for (let i = 0; i < 400; i++) {
    if (await page.locator('[data-test="heart"]').count()) break;
    const sel = ['[data-test^="stop-"]:not(.hit)', '.hug-ring', '[data-test="card-sorry"]:not(.dim)', '[data-test="block"].loose.nudge'];
    for (const s of sel) {
      if (await page.locator(s).count()) {
        if (s === '.hug-ring') { for (const id of ['p1', 'p2']) await tap(t, `[data-test="chimp-${id}"]`); }
        else await tap(t, s);
        break;
      }
    }
    await page.waitForTimeout(50);
  }
  await page.waitForTimeout(700);
  const from = await t.centre('[data-test="heart"]');
  const to = await t.centre('[data-test="chimp-p2"]');
  const dir = to.x > from.x ? 1 : -1;
  const far = (await t.centre('[data-test="chimp-p1"]')).x === to.x ? to : (dir > 0 ? await t.centre('[data-test="chimp-p2"]') : await t.centre('[data-test="chimp-p1"]'));
  // Any touch sends the heart the moment the finger lands (no drag, no spring-back), and the game
  // then carries on by itself: the finger is still down, and the hurt child never taps.
  await t.touch('touchStart', [from]);
  let carriedOn = true;
  await page.waitForFunction(() => !document.querySelector('[data-test="heart"]'), null, { timeout: 15000 }).catch(() => (carriedOn = false));
  await t.touch('touchEnd', []);
  ok('the heart sends on touch-down', carriedOn);
  ok('the game carries on without the hurt child tapping', carriedOn);
  void far;
  await t.close();
}
// ---- D. sharing: if nobody passes the hat, Nana Owl does, and the game carries on ----
{
  const t = await open(true, { scene: 'share', duo: true });
  const { page } = t;
  for (let i = 0; i < 600; i++) {
    if (await page.locator('[data-test="hat"]').count()) break;
    const sel = ['[data-test^="stop-"]:not(.hit)', '.hug-ring', '[data-test="card-wait"]:not(.dim)', '[data-test^="toot-"]'];
    for (const s of sel) {
      if (await page.locator(s).count()) {
        if (s === '.hug-ring') { for (const id of ['p1', 'p2']) await tap(t, `[data-test="chimp-${id}"]`); }
        else await tap(t, s);
        break;
      }
    }
    await page.waitForTimeout(50);
  }
  ok('the hat is offered when the ride is over', await page.locator('[data-test="hat"]').count() === 1);
  const box = await page.locator('[data-test="hat"]').evaluate((el) => [el.offsetWidth, el.offsetHeight]);
  ok('the hat is big enough to tap', box[0] >= 120 && box[1] >= 120, `(${box.join('x')})`);
  // nobody touches anything
  let passed = true;
  await page.waitForFunction(() => !document.querySelector('[data-test="hat"]'), null, { timeout: 12000 }).catch(() => (passed = false));
  ok('Nana Owl passes the hat if nobody does', passed);
  let carriedOn = true;
  await page.waitForSelector('[data-test^="toot-"]', { timeout: 15000 }).catch(() => (carriedOn = false));
  ok('the next turn starts without anybody being made to pass it', carriedOn);
  await t.close();
}
// ---- E. blocks: the block a child touches is the one that moves, first time and when rebuilding ----
for (const duo of [false, true]) {
  const t = await open(true, { scene: 'sorry', duo });
  const { page } = t;
  let right = 0, wrong = 0, rebuilt = false;
  for (let i = 0; i < 700 && !rebuilt; i++) {
    const has = async (s) => (await page.locator(s).count()) > 0;
    if (await has('[data-test^="stop-"]:not(.hit)')) await tap(t, '[data-test^="stop-"]:not(.hit)');
    else if (await has('.hug-ring')) { for (const id of ['p1', 'p2']) if (await has(`[data-test="chimp-${id}"]`)) await tap(t, `[data-test="chimp-${id}"]`); }
    else if (await has('[data-test="card-sorry"]:not(.dim):not(.chosen)')) await tap(t, '[data-test="card-sorry"]');
    else if (await has('[data-test="heart"]')) await tap(t, '[data-test="heart"]');
    else if (await has('.block.loose.nudge')) {
      // touch the lowest loose block near the top of its picture, where another block's touch area overlaps it
      const pick = await page.evaluate(() => {
        const ls = [...document.querySelectorAll('.block.loose')].sort((a, b) => b.offsetTop - a.offsetTop);
        const r = ls[0].getBoundingClientRect();
        return { col: ls[0].style.background, x: r.left + r.width / 2, y: r.top + r.height * 0.3, left: ls.length, tower: document.querySelectorAll('.block.settled').length };
      });
      await page.touchscreen.tap(pick.x, pick.y);
      await page.waitForTimeout(80);
      const moved = await page.evaluate((col) => ![...document.querySelectorAll('.block')].find((x) => x.style.background === col).classList.contains('loose'), pick.col);
      moved ? right++ : wrong++;
      await page.waitForTimeout(650);
      if (await has('[data-test="tick"]')) rebuilt = true;
    } else if (await has('[data-test="tick"]')) rebuilt = true;
    await page.waitForTimeout(50);
  }
  const tower = await page.evaluate(() => [...document.querySelectorAll('.block')].map((b) => [b.offsetLeft, b.offsetTop, b.classList.contains('loose')]));
  const neat = tower.length === 6 && tower.every((b) => b[0] === 592 && !b[2]) && new Set(tower.map((b) => b[1])).size === 6;
  ok(`blocks, ${duo ? 'two players' : 'one player'}: the touched block is the one that moves`, wrong === 0 && right >= 6, `(${right} of ${right + wrong})`);
  ok(`blocks, ${duo ? 'two players' : 'one player'}: the rebuilt tower is whole`, rebuilt && neat);
  await t.close();
}

// ---- F. a child who taps once a second still finishes the hug ----
{
  const t = await open(false, { scene: 'kind', duo: false });
  const { page } = t;
  await page.waitForSelector('[data-test="stop-p1"]', { timeout: 60000 });
  await page.waitForTimeout(700);
  await tap(t, '[data-test="stop-p1"]');
  await page.waitForSelector('.hug-ring', { timeout: 20000 });
  let taps = 0;
  while (taps < 12 && (await page.locator('.hug-ring').count())) {
    await tap(t, '[data-test="chimp-p1"]');
    taps++;
    await page.waitForTimeout(1000);
  }
  ok('taps one second apart finish the hug within ten taps', taps <= 10 && !(await page.locator('.hug-ring').count()), `(${taps} taps)`);
  await t.close();
}

// ---- G. a prompt is not repeated over a child who is busy, but is repeated to one who has stopped ----
{
  const t = await open(false, { scene: 'sorry', duo: false });
  const { page } = t;
  const said = () => page.evaluate(() => window.__plays.filter((s) => s.includes('s.intro')).length);
  await page.waitForFunction(() => window.__plays.some((s) => s.includes('s.intro')), null, { timeout: 15000 });
  const t0 = Date.now();
  // one touch every three seconds: slower than a busy child, quicker than the eight-second quiet spell
  for (const at of [3000, 6000]) {
    await page.waitForTimeout(Math.max(0, at - (Date.now() - t0)));
    await tap(t, '.block.loose');
  }
  await page.waitForTimeout(Math.max(0, 13000 - (Date.now() - t0)));
  ok('the prompt is not said again while the child is tapping', (await said()) === 1, `(said ${await said()} times in 13 s)`);
  // (a slow machine can stretch the quiet spell, so wait for the second saying instead of a fixed time)
  await page.waitForFunction(() => window.__plays.filter((s) => s.includes('s.intro')).length >= 2, null, { timeout: 15000 }).catch(() => {});
  ok('the prompt is said again once the child has stopped', (await said()) === 2, `(said ${await said()} times)`);
  await t.close();
}

// ---- H. the treehouse: a short pause before places take taps; two players get them on the chooser's half ----
{
  const t = await open(false, { scene: 'hub', duo: false });
  const { page } = t;
  await page.waitForSelector('[data-test="place-no"]');
  await page.waitForTimeout(250);
  await tap(t, '[data-test="place-no"]');
  await page.waitForTimeout(700);
  ok('a tap as the treehouse appears chooses nothing', (await page.evaluate(() => window.__scene)) === 'hub');
  await page.waitForTimeout(700);
  await tap(t, '[data-test="place-no"]');
  let went = true;
  await page.waitForFunction(() => window.__scene === 'no', null, { timeout: 10000 }).catch(() => (went = false));
  ok('a moment later the same tap chooses the place', went);
  await t.close();
}
for (const chooser of [0, 1]) {
  const t = await open(true, { scene: 'hub', duo: true, chooser });
  const { page } = t;
  await page.waitForSelector('[data-test="place-share"]');
  await page.waitForTimeout(700);
  const boxes = await page.evaluate(() => [...document.querySelectorAll('.place:not(.ladder)')].map((p) => ({ l: p.offsetLeft, t: p.offsetTop, w: p.offsetWidth, h: p.offsetHeight })));
  const onHalf = boxes.every((b) => (chooser === 0 ? b.l + b.w <= 640 : b.l >= 640));
  const apart = boxes.every((a, i) => boxes.every((b, j) => i === j || a.l + a.w <= b.l || b.l + b.w <= a.l || a.t + a.h <= b.t || b.t + b.h <= a.t));
  const hat = await page.evaluate((c) => !!document.querySelector(`[data-test="chimp-p${c + 1}"] .hat`), chooser);
  ok(`two players, ${chooser ? 'right' : 'left'} child's turn: all six places are on their half, apart, and their chimp has the hat`, onHalf && apart && hat && boxes.every((b) => b.w >= 150 && b.h >= 150));
  if (chooser === 0) await page.screenshot({ path: shots + '/check-hub-duo.png' });
  await t.close();
}

// ---- I. after two unhelpful picks, only the helpful card is offered ----
{
  const t = await open(true, { scene: 'kind', duo: false });
  const { page } = t;
  // watch the cards from inside the page: in fast mode a picked card is on screen for only a moment
  await page.evaluate(() => {
    window.__tried = 0;
    window.__green = 0;
    new MutationObserver((ms) => ms.forEach((m) => {
      const el = m.target;
      if (el.dataset?.test !== 'card-play' || el.__seen) return;
      if (el.classList.contains('tried')) { el.__seen = true; window.__tried++; }
      if (el.classList.contains('chosen')) { el.__seen = true; window.__green++; }
    })).observe(document.body, { attributes: true, attributeFilter: ['class'], subtree: true });
  });
  const tried = () => page.evaluate(() => window.__tried + window.__green);
  for (let i = 0; i < 900 && (await tried()) < 2; i++) {
    const has = async (s) => (await page.locator(s).count()) > 0;
    if (await has('[data-test^="stop-"]:not(.hit)')) await tap(t, '[data-test^="stop-"]:not(.hit)');
    else if (await has('[data-test="card-play"]:not(.dim):not(.tried)')) await tap(t, '[data-test="card-play"]:not(.dim):not(.tried)').catch(() => {});
    else if (await has('.hug-ring')) await tap(t, '[data-test="chimp-p1"]');
    await page.waitForTimeout(50);
  }
  let offered = true;
  await page.waitForFunction(() => document.querySelector('[data-test="card-help"]:not(.dim)') && !document.querySelector('.card.tried'), null, { timeout: 15000 }).catch(() => (offered = false));
  await page.waitForTimeout(300);
  const seen = await page.evaluate(() => ({ tried: window.__tried, green: window.__green }));
  ok('an unhelpful pick is not shown with the green "yes" look', seen.tried === 2 && seen.green === 0, `(${JSON.stringify(seen)})`);
  ok('after two unhelpful picks only the helpful card is offered', offered && (await page.locator('[data-test="card-play"]').count()) === 0 && (await page.locator('[data-test="card-help"]').count()) === 1);
  await t.close();
}
// ---- J. the train scene: a tap on the train itself drives it ----
{
  const t = await open(true, { scene: 'share', duo: false });
  const { page } = t;
  let drove = false;
  for (let i = 0; i < 600 && !drove; i++) {
    const has = async (s) => (await page.locator(s).count()) > 0;
    if (await has('[data-test^="stop-"]:not(.hit)')) await tap(t, '[data-test^="stop-"]:not(.hit)');
    else if (await has('.hug-ring')) await tap(t, '[data-test="chimp-p1"]');
    else if (await has('[data-test="card-wait"]:not(.dim):not(.chosen)')) await tap(t, '[data-test="card-wait"]');
    else if (await has('[data-test="toot-p1"]')) {
      // never touch the button: tap the engine four times
      for (let k = 0; k < 4; k++) { await tap(t, '.train-car'); await page.waitForTimeout(150); }
      drove = true;
    }
    await page.waitForTimeout(50);
  }
  let done = true;
  await page.waitForSelector('[data-test="hat"]', { timeout: 10000 }).catch(() => (done = false));
  ok('tapping the train itself takes it all the way round', drove && done);
  await t.close();
}
// ---- K. smaller things: the basket fills, the new plan answers a tap, "now you say it" shows who talks ----
{
  const t = await open(true, { scene: 'kind', duo: false });
  const { page } = t;
  // In fast mode the six apples can be on screen for only 15ms before
  // the thank-you ends. Count simultaneous apples on insertion, not every 40ms.
  await page.evaluate(() => {
    window.__mostApples = 0;
    new MutationObserver(() => {
      const kept = [...document.querySelectorAll('img.e-apple')].filter(a => !a.closest('[data-test="apple"]'));
      window.__mostApples = Math.max(window.__mostApples, kept.length);
    }).observe(document.body, { childList: true, subtree: true });
  });
  let most = 0;
  for (let i = 0; i < 700; i++) {
    const has = async (s) => (await page.locator(s).count()) > 0;
    most = await page.evaluate(() => window.__mostApples);
    if (most >= 6 || (await has('[data-test="ball"]'))) break;
    if (await has('[data-test^="stop-"]:not(.hit)')) await tap(t, '[data-test^="stop-"]:not(.hit)');
    else if (await has('.hug-ring')) await tap(t, '[data-test="chimp-p1"]');
    else if (await has('[data-test="card-help"]:not(.dim):not(.chosen)')) await tap(t, '[data-test="card-help"]');
    else if (await has('[data-test="apple"].nudge')) await tap(t, '[data-test="apple"].nudge');
    await page.waitForTimeout(40);
  }
  ok('every apple that goes in can be seen in the basket', most === 6, `(${most} of 6)`);
  await t.close();
}
{
  const t = await open(false, { scene: 'no', duo: false });
  const { page } = t;
  let hopped = false;
  for (let i = 0; i < 900 && !hopped; i++) {
    const has = async (s) => (await page.locator(s).count()) > 0;
    if (await has('[data-test="toy-p1"]')) {
      await page.waitForTimeout(500);
      await tap(t, '[data-test="toy-p1"]');
      hopped = await page.locator('[data-test="toy-p1"].hop').count() === 1;
      break;
    }
    if (await has('[data-test^="stop-"]:not(.hit)')) await tap(t, '[data-test^="stop-"]:not(.hit)');
    else if (await has('.hug-ring')) { for (let k = 0; k < 4; k++) await tap(t, '[data-test="chimp-p1"]'); }
    else if (await has('.card:not(.dim):not(.chosen)')) await tap(t, '.card:not(.dim):not(.chosen)');
    else if (await has('[data-test="biscuit"]')) {
      // A biscuit that has been eaten leaves the page by itself, perhaps just after it was counted.
      // So find it and measure it in one step. If it has gone, there is nothing to tap this time round.
      const at = await page.evaluate(() => {
        const r = document.querySelector('[data-test="biscuit"]')?.getBoundingClientRect();
        return r && r.width > 0 && r.height > 0 ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null;
      });
      if (at) await page.touchscreen.tap(at.x, at.y);
    }
    else if (await has('[data-test="chimp-p1"].nudge')) await tap(t, '[data-test="chimp-p1"]');
    await page.waitForTimeout(100);
  }
  ok('the new plan hops when it is tapped', hopped);
  await t.close();
}
{
  const t = await open(false, { scene: 'sorry', duo: true });
  const { page } = t;
  let cue = null;
  for (let i = 0; i < 1500 && !cue; i++) {
    const has = async (s) => (await page.locator(s).count()) > 0;
    if (await has('.say-cue')) { cue = await page.evaluate(() => { const c = document.querySelector('.say-cue'); const r = c.getBoundingClientRect(); return { face: !!c.querySelector('.dot'), x: r.left + r.width / 2, glow: document.querySelector('.banner.choosing')?.dataset.p }; }); break; }
    if (await has('[data-test^="stop-"]:not(.hit)')) await tap(t, '[data-test^="stop-"]:not(.hit)');
    else if (await has('.hug-ring')) { for (const id of ['p1', 'p2']) for (let k = 0; k < 4; k++) await tap(t, `[data-test="chimp-${id}"]`); }
    else if (await has('[data-test="card-sorry"]:not(.dim):not(.chosen)')) await tap(t, '[data-test="card-sorry"]');
    else if (await has('.block.loose.nudge')) await tap(t, '.block.loose.nudge');
    await page.waitForTimeout(100);
  }
  ok('"now you say it" shows the child\'s face in a speech bubble on their own side, with their name tag glowing', !!cue && cue.face && (cue.glow === 'p1' ? cue.x < 640 : cue.x > 640), `(${JSON.stringify(cue)})`);
  await t.close();
}
// ---- L. Lily Pond: the leaf that is tapped is hopped to, every chimp wobbles once and recovers, both taste answers are right ----
for (const [duo, answer] of [[false, 'yum'], [false, 'notforme'], [true, 'yum']]) {
  const t = await open(true, { scene: 'try', duo });
  const { page } = t;
  await page.evaluate(() => {
    window.__wobbles = {};
    new MutationObserver((ms) => ms.forEach((m) => {
      const el = m.target;
      const id = el.dataset?.test;
      if (!id?.startsWith('chimp-')) return;
      const inWater = el.classList.contains('in-water');
      if (inWater && !el.__in) window.__wobbles[id] = (window.__wobbles[id] ?? 0) + 1;
      el.__in = inWater;
    })).observe(document.body, { attributes: true, attributeFilter: ['class'], subtree: true });
  });
  let hops = 0, landed = 0, cheered = null, leafBox = null, done = false;
  for (let i = 0; i < 900 && !done; i++) {
    const has = async (s) => (await page.locator(s).count()) > 0;
    if (await has('[data-test="tick"]')) done = true;
    else if (await has('[data-test^="stop-"]:not(.hit)')) {
      if (duo && cheered === null) {
        // the child whose chimp is not the worried one taps their own chimp: it cheers
        await tap(t, '[data-test="chimp-p2"]');
        cheered = await page.evaluate(() => [...document.querySelectorAll('.cloud')].some((c) => /can do it|Go on|here/.test(c.textContent)) && !!document.querySelector('.cheer-heart'));
      }
      await tap(t, '[data-test^="stop-"]:not(.hit)');
    } else if (await has('.hug-ring')) await tap(t, '[data-test="chimp-p1"]');
    else if (await has(`[data-test="card-${answer}"]:not(.dim):not(.chosen)`)) await tap(t, `[data-test="card-${answer}"]:not(.dim):not(.chosen)`);
    else if (await has('[data-test="card-try"]:not(.dim):not(.chosen)')) await tap(t, '[data-test="card-try"]');
    else if (await has('.leaf.nudge')) {
      const leaf = await page.locator('.leaf.nudge').first().evaluate((el) => ({ id: el.dataset.test, x: el.offsetLeft + 75, y: el.offsetTop + 75, w: el.offsetWidth, h: el.offsetHeight }));
      leafBox = leaf;
      await page.touchscreen.tap(leaf.x, leaf.y);
      await page.waitForTimeout(250);
      hops++;
      // the chimp on that side is now on (or, after a wobble, beside) the leaf that was tapped
      const who = leaf.id.split('-')[1];
      const at = await page.locator(`[data-test="chimp-${who}"]`).evaluate((el) => ({ x: el.offsetLeft + el.offsetWidth / 2, y: el.offsetTop + el.offsetHeight }));
      if (Math.abs(at.x - leaf.x) < 110 && Math.abs(at.y - leaf.y) < 90) landed++;
    } else if (await has('[data-test^="fruit-"].nudge')) await tap(t, '[data-test^="fruit-"].nudge');
    await page.waitForTimeout(40);
  }
  const wob = await page.evaluate(() => window.__wobbles);
  const who = duo ? 'two players' : 'one player';
  if (answer === 'yum') {
    ok(`pond, ${who}: a tap on the next leaf hops the chimp to it`, hops >= (duo ? 8 : 4) && landed === hops, `(${landed} of ${hops})`);
    ok(`pond, ${who}: each chimp wobbles exactly once and gets across`, done && wob['chimp-p1'] === 1 && wob['chimp-p2'] === 1, `(${JSON.stringify(wob)})`);
    ok(`pond, ${who}: a leaf is big enough to tap`, !!leafBox && leafBox.w >= 150 && leafBox.h >= 150);
  }
  if (duo) ok('pond, two players: the waiting child can cheer while the other does Stop, and a heart goes to their friend', cheered === true);
  else ok(`pond: "${answer === 'yum' ? 'Yum!' : 'Not for me.'}" is accepted and the scene finishes`, done);
  if (done && answer === 'yum' && !duo) {
    const last = await page.evaluate(() => window.__game.save.profiles[0].last?.try);
    ok('the day a place was played is saved', !!last && Date.now() - last < 60000);
  }
  await t.close();
}

// ---- M. the Toy Room: the toy touched is the one tidied, clothes go on the chimp they hang beside, the door opens last ----
{
  const t = await open(false, { scene: 'job', duo: false });
  const { page } = t;
  await page.waitForSelector('[data-test="toy-0"]');
  await page.waitForTimeout(900);
  await tap(t, '[data-test="toy-0"]');
  await page.waitForTimeout(700);
  ok('toy room: a toy tapped before tidy-up time stays where it is', (await page.locator('[data-test="toy-0"]:not(.settled)').count()) === 1);
  await t.close();
}
for (const duo of [false, true]) {
  const t = await open(true, { scene: 'job', duo });
  const { page } = t;
  let right = 0, wrong = 0, cheered = null, worn = 0, wornWrong = 0, doorShutWhileBusy = true, done = false, laterPic = null;
  for (let i = 0; i < 900 && !done; i++) {
    const has = async (s) => (await page.locator(s).count()) > 0;
    if (await has('[data-test="tick"]')) done = true;
    else if (await has('[data-test^="stop-"]:not(.hit)')) await tap(t, '[data-test^="stop-"]:not(.hit)');
    else if (await has('.hug-ring')) { for (const id of ['p1', 'p2']) if (await has(`[data-test="chimp-${id}"]`)) await tap(t, `[data-test="chimp-${id}"]`); }
    else if (await has('[data-test="card-now"]:not(.dim):not(.chosen)')) {
      if (duo && cheered === null) {
        await tap(t, '[data-test="chimp-p2"]');
        cheered = await page.evaluate(() => [...document.querySelectorAll('.cloud')].some((c) => /Come on|go|can do it/.test(c.textContent)) && !!document.querySelector('.cheer-heart'));
      }
      if (laterPic === null) laterPic = await page.locator('[data-test="card-later"] img').first().getAttribute('class').catch(() => null);
      await tap(t, '[data-test="card-now"]');
    } else if (await has('[data-test^="toy-"].nudge')) {
      doorShutWhileBusy &&= !(await has('.garden-door.open'));
      // touch the lowest toy still waiting, near the top of its box, where a neighbour's touch area is closest
      const pick = await page.evaluate(() => {
        const ls = [...document.querySelectorAll('[data-test^="toy-"]:not(.settled)')].sort((a, b) => b.offsetTop - a.offsetTop);
        return { id: ls[0].dataset.test, x: ls[0].offsetLeft + 65, y: ls[0].offsetTop + 130 * 0.3 };
      });
      await page.touchscreen.tap(pick.x, pick.y);
      await page.waitForTimeout(60);
      (await page.locator(`[data-test="${pick.id}"].settled`).count()) || !(await page.locator(`[data-test="${pick.id}"]`).count()) ? right++ : wrong++;
    } else if (await has('[data-test^="wear-"].nudge')) {
      // while there is still something to put on, the door is shut
      doorShutWhileBusy &&= !(await has('.garden-door.open'));
      const id = await page.locator('[data-test^="wear-"].nudge').first().getAttribute('data-test');
      const [, pid, what] = id.split('-');
      await tap(t, `[data-test="${id}"]`);
      await page.waitForTimeout(150);
      const on = await page.evaluate(({ pid, what }) => ({
        mine: document.querySelector(`[data-test="chimp-${pid}"] .wear-${what}`)?.childElementCount > 0,
        other: [...document.querySelectorAll('.chimp')].filter((c) => c.dataset.test !== `chimp-${pid}`).some((c) => c.querySelector(`.wear-${what}`)?.childElementCount > 0 && !c.dataset.had?.includes(what)),
      }), { pid, what });
      on.mine ? worn++ : wornWrong++;
      await page.evaluate(({ pid, what }) => { const c = document.querySelector(`[data-test="chimp-${pid}"]`); c.dataset.had = (c.dataset.had ?? '') + what; }, { pid, what });
    }
    await page.waitForTimeout(40);
  }
  const who = duo ? 'two players' : 'one player';
  ok(`toy room, ${who}: the toy touched is the one that goes in the box`, right === 8 && wrong === 0, `(${right} of ${right + wrong})`);
  ok(`toy room, ${who}: every piece of clothing lands on the chimp it hangs beside`, worn === (duo ? 6 : 3) && wornWrong === 0, `(${worn} of ${worn + wornWrong})`);
  ok(`toy room, ${who}: the door stays shut until the jobs are done, then opens`, done && doorShutWhileBusy && (await page.locator('.garden-door.open').count()) === 1);
  if (duo) ok('toy room, two players: the child who is not choosing can cheer, and a heart goes to their friend', cheered === true);
  if (!duo) ok('toy room: the "later" card does not use the teddy, which is the picture for this place', !!laterPic && !laterPic.includes('e-teddy'), `(${laterPic})`);
  if (!duo) await page.screenshot({ path: shots + '/check-job-done.png' });
  await t.close();
}

// ---- N. the treehouse with six places: fixed spots, big enough, and a sparkle on what nobody here has played this week ----
{
  const spots = [];
  for (const last of [[{}], [{ sorry: 0, kind: 8, try: 6 }]]) {
    const t = await open(true, { scene: 'hub', duo: false, last });
    const { page } = t;
    await page.waitForSelector('[data-test="place-job"]');
    await page.waitForTimeout(700);
    const places = await page.evaluate(() => [...document.querySelectorAll('.place:not(.ladder)')].map((p) => ({ id: p.dataset.test.slice(6), l: p.offsetLeft, t: p.offsetTop, w: p.offsetWidth, h: p.offsetHeight, fresh: p.dataset.fresh === '1' })));
    spots.push(places);
    if (spots.length === 1) {
      const apart = places.every((a, i) => places.every((b, j) => i === j || a.l + a.w + 20 <= b.l || b.l + b.w + 20 <= a.l));
      ok('treehouse, one player: six places in one row, on the screen, apart and big enough', places.length === 6 && apart && places.every((b) => b.l >= 0 && b.l + b.w <= 1280 && b.w >= 150 && b.h >= 150 && b.t === places[0].t));
      ok('treehouse: with nothing played yet, every place has the sparkle', places.every((p) => p.fresh));
      await page.screenshot({ path: shots + '/check-hub-solo.png' });
    } else {
      const fresh = places.filter((p) => p.fresh).map((p) => p.id).sort().join(',');
      ok('treehouse: the sparkle is only on places not played in the last seven days', fresh === 'job,kind,no,share', `(${fresh})`);
      ok('treehouse: every place keeps its own spot', spots[0].every((p, i) => p.id === places[i].id && p.l === places[i].l && p.t === places[i].t));
    }
    await t.close();
  }
  {
    // a child who taps the sparkle itself has chosen that place
    const t = await open(false, { scene: 'hub', duo: false, last: [{ sorry: 0 }] });
    const { page } = t;
    await page.waitForSelector('[data-test="place-try"] .fresh');
    await page.waitForTimeout(2600);
    const c = await t.centre('[data-test="place-try"] .fresh');
    await page.touchscreen.tap(c.x + 14, c.y - 14);
    let went = true;
    await page.waitForFunction(() => window.__scene === 'try', null, { timeout: 10000 }).catch(() => (went = false));
    ok('treehouse: a tap on the sparkle chooses the place it sits on', went);
    await t.close();
  }
  // two players: a place either child has played this week has no sparkle
  const t = await open(true, { scene: 'hub', duo: true, chooser: 0, last: [{ try: 1 }, { job: 2, try: 30 }] });
  const { page } = t;
  await page.waitForSelector('[data-test="place-job"]');
  await page.waitForTimeout(500);
  const fresh = await page.evaluate(() => [...document.querySelectorAll('.place:not(.ladder)')].filter((p) => p.dataset.fresh === '1').map((p) => p.dataset.test.slice(6)).sort().join(','));
  ok('treehouse, two players: no sparkle on a place either child has played this week', fresh === 'kind,no,share,sorry', `(${fresh})`);
  // a save from before play dates were kept: what has been played counts as played today
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('chimp-treehouse-v1'));
    s.profiles.forEach((p) => { delete p.last; p.plays = { sorry: 2, no: 1 }; });
    localStorage.setItem('chimp-treehouse-v1', JSON.stringify(s));
  });
  await page.reload();
  await page.waitForFunction(() => window.__scene === 'start');
  const old = await page.evaluate(() => window.__game.save.profiles[0].last);
  ok('an older save: places already played do not sparkle, new ones do', !!old?.sorry && !!old?.no && !old?.try && Date.now() - old.sorry < 60000);
  await t.close();
}
// ---- O. a long chimp name typed by a grown-up fits its button; the turn hat stays on the chimp's head ----
{
  const t = await open(true, { scene: 'hub', duo: true });
  const { page } = t;
  await page.evaluate(() => {
    const g = window.__game;
    g.save.profiles[0].chimp.name = 'Marshmallowy';
    g.save.profiles[1].chimp.name = 'Banana Crisp';
    g.go('meet', { makerOnly: true });
  });
  for (let step = 0; step < 2; step++) {
    await page.waitForTimeout(900);
    for (const id of ['p1', 'p2']) if (await page.locator(`[data-test="tick-${id}"]`).count()) { await tap(t, `[data-test="tick-${id}"]`); await page.waitForTimeout(200); }
  }
  await page.waitForSelector('[data-test="name-p2-0"]');
  await page.waitForTimeout(700);
  const fit = await page.evaluate(() => ['name-p1-0', 'name-p2-0'].map((id) => {
    const b = document.querySelector(`[data-test="${id}"]`);
    const w = b.firstElementChild;
    return { name: b.textContent, inside: !!w && w.scrollWidth <= b.clientWidth && w.offsetHeight <= b.clientHeight, size: parseInt(getComputedStyle(b).fontSize) };
  }));
  ok('long chimp names (one long word, two words) fit inside their buttons', fit.every((f) => f.inside && f.size >= 16), `(${JSON.stringify(fit)})`);
  await page.screenshot({ path: shots + '/check-names.png' });
  await t.close();
}
{
  const t = await open(false, { scene: 'hub', duo: true, chooser: 0 });
  const { page } = t;
  await page.waitForSelector('[data-test="chimp-p1"] .hat');
  await page.waitForTimeout(1200);
  await page.evaluate(() => (document.querySelector('[data-test="chimp-p1"]').dataset.anim = 'bounce'));
  const rows = [];
  for (let i = 0; i < 14; i++) {
    rows.push(await page.evaluate(() => { const c = document.querySelector('[data-test="chimp-p1"]'); return [c.querySelector('.hat').getBoundingClientRect().top, c.querySelector('.head ellipse.fur').getBoundingClientRect().top]; }));
    await page.waitForTimeout(70);
  }
  const tops = rows.map((r) => r[0]);
  const gaps = rows.map((r) => r[1] - r[0]);
  const travel = Math.max(...tops) - Math.min(...tops);
  const slip = Math.max(...gaps) - Math.min(...gaps);
  ok('the turn hat bounces with the chimp, and stays on its head', travel >= 10 && slip <= 4, `(moves ${Math.round(travel)} px, slips ${Math.round(slip)} px)`);
  await t.close();
}
// ---- P. the treehouse ladder: upstairs and back, the same child still choosing ----
{
  const t = await open(false, { scene: 'hub', duo: true, chooser: 1, last: [{ ask: 0, manners: 0, feel: 0, smile: 0 }, {}] });
  const { page } = t;
  await page.waitForSelector('[data-test="ladder"]');
  await page.waitForTimeout(2600);
  const down = await page.evaluate(() => ({ n: document.querySelectorAll('.place:not(.ladder)').length, ladderX: document.querySelector('[data-test="ladder"]').offsetLeft, fresh: document.querySelector('[data-test="ladder"]').dataset.fresh === '1' }));
  ok('treehouse: the ladder is on the chooser\'s half, and has no sparkle when everything upstairs has been played this week', down.n === 6 && down.ladderX >= 640 && !down.fresh, `(${JSON.stringify(down)})`);
  await tap(t, '[data-test="ladder"]');
  await page.waitForSelector('[data-test="place-ask"]', { timeout: 8000 });
  await page.waitForTimeout(2600);
  const up = await page.evaluate(() => ({
    places: [...document.querySelectorAll('.place:not(.ladder)')].map((p) => p.dataset.test.slice(6)).join(','),
    onHalf: [...document.querySelectorAll('.place')].every((p) => p.offsetLeft >= 640),
    apart: [...document.querySelectorAll('.place')].every((a, i, all) => all.every((b, j) => i === j || a.offsetLeft + a.offsetWidth <= b.offsetLeft || b.offsetLeft + b.offsetWidth <= a.offsetLeft || a.offsetTop + a.offsetHeight <= b.offsetTop || b.offsetTop + b.offsetHeight <= a.offsetTop)),
    hat: !!document.querySelector('[data-test="chimp-p2"] .hat'),
    chooser: window.__game.save.chooser,
  }));
  ok('treehouse: up the ladder are the newer places, on the same child\'s half, and it is still that child\'s turn', up.places === 'ask,manners,feel,smile,practice,story' && up.onHalf && up.apart && up.hat && up.chooser === 1, `(${JSON.stringify(up)})`);
  await page.screenshot({ path: shots + '/check-hub-up.png' });
  await tap(t, '[data-test="ladder"]');
  await page.waitForSelector('[data-test="place-sorry"]', { timeout: 8000 });
  await page.waitForTimeout(2600);
  await tap(t, '[data-test="place-try"]');
  let went = true;
  await page.waitForFunction(() => window.__scene === 'try', null, { timeout: 10000 }).catch(() => (went = false));
  ok('treehouse: back down the ladder, and a place can be chosen; the turn then passes on', went && (await page.evaluate(() => window.__game.save.chooser)) === 2);
  await t.close();
}
{
  const t = await open(true, { scene: 'hub', duo: false, last: [{ sorry: 0 }] });
  const { page } = t;
  await page.waitForSelector('[data-test="ladder"]');
  await page.waitForTimeout(500);
  ok('treehouse: the ladder sparkles when a place upstairs has not been played this week', await page.evaluate(() => document.querySelector('[data-test="ladder"]').dataset.fresh === '1'));
  await t.close();
}

// ---- Q. Kite Hill: the kite waits for the boost, the knots are on the helper's half, Nana Owl is asked last ----
for (const duo of [false, true]) {
  const t = await open(true, { scene: 'ask', duo });
  const { page } = t;
  let early = null, knotsSide = null, owl = false, cues = 0, done = false;
  await page.evaluate(() => {
    window.__cues = [];
    new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => n.classList?.contains('say-cue') && window.__cues.push(parseFloat(n.style.left) < 640 ? 'left' : 'right')))).observe(document.body, { childList: true, subtree: true });
  });
  for (let i = 0; i < 1200 && !done; i++) {
    const has = async (s) => (await page.locator(s).count()) > 0;
    if (await has('[data-test="tick"]')) done = true;
    else if (await has('[data-test^="stop-"]:not(.hit)')) await tap(t, '[data-test^="stop-"]:not(.hit)');
    else if (await has('.hug-ring')) await tap(t, '[data-test="chimp-p1"]');
    else if (await has('[data-test="card-ask"]:not(.dim):not(.chosen)')) await tap(t, '[data-test="card-ask"]');
    else if (await has('[data-test^="knot-"].nudge')) {
      if (knotsSide === null) knotsSide = await page.evaluate(() => [...document.querySelectorAll('[data-test^="knot-"]')].every((k) => k.offsetLeft + 65 < 640));
      await tap(t, '[data-test^="knot-"].nudge');
    } else if (await has('[data-test="owl"].nudge')) { owl = true; await tap(t, '[data-test="owl"]'); }
    else if (await has('[data-test="kite"].nudge')) await tap(t, '[data-test="kite"]');
    else if (await has('[data-test="chimp-p2"].nudge') && !(await has('[data-test="chimp-p1"].nudge'))) {
      // the helper's child is being asked to lift. First the other child taps the kite too early: nothing happens.
      if (duo && early === null && (await page.evaluate(() => window.__scene === 'ask' && document.querySelector('[data-test="kite"]') && !document.querySelector('.card')))) {
        const boosting = await page.evaluate(() => document.querySelector('[data-test="chimp-p2"]').dataset.anim === 'idle' && document.querySelector('[data-test="chimp-p2"]').dataset.mood === 'joy');
        if (boosting) {
          const before = await page.evaluate(() => document.querySelector('[data-test="kite"]').offsetTop);
          await tap(t, '[data-test="kite"]');
          await page.waitForTimeout(120);
          early = await page.evaluate((before) => document.querySelector('[data-test="kite"]').offsetTop === before && !document.querySelector('[data-test="kite"]').classList.contains('settled'), before);
        }
      }
      await tap(t, '[data-test="chimp-p2"]');
    } else if (await has('[data-test^="chimp-"].nudge')) await tap(t, '[data-test^="chimp-"].nudge');
    await page.waitForTimeout(40);
  }
  cues = await page.evaluate(() => window.__cues);
  const who = duo ? 'two players' : 'one player';
  ok(`kite hill, ${who}: plays to the end, with the knots on the helper's half and Nana Owl asked last`, done && knotsSide === true && owl, `(${JSON.stringify({ done, knotsSide, owl })})`);
  if (duo) {
    ok('kite hill, two players: tapping the kite before the boost does nothing', early === true, `(${early})`);
    ok('kite hill, two players: each child is invited to say "Can you help me, please?" once', cues.filter((c) => c === 'left').length === 1 && cues.filter((c) => c === 'right').length === 1, `(${cues.join(',')})`);
  } else ok('kite hill, one player: the child is invited to say the words once', cues.length === 1, `(${cues.join(',')})`);
  await t.close();
}

// ---- R. the Bubble Stall: please and thank you for each child, and only the wand that was asked for answers ----
for (const duo of [false, true]) {
  const t = await open(true, { scene: 'manners', duo });
  const { page } = t;
  let wrongIgnored = null, served = 0, done = false, sides = [];
  await page.evaluate(() => {
    window.__cues = [];
    new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => n.classList?.contains('say-cue') && window.__cues.push((parseFloat(n.style.left) < 640 ? 'left ' : 'right ') + n.textContent)))).observe(document.body, { childList: true, subtree: true });
  });
  for (let i = 0; i < 1200 && !done; i++) {
    const has = async (s) => (await page.locator(s).count()) > 0;
    if (await has('[data-test="tick"]')) done = true;
    else if (await has('[data-test^="stop-"]:not(.hit)')) await tap(t, '[data-test^="stop-"]:not(.hit)');
    else if (await has('.hug-ring')) await tap(t, '[data-test="chimp-p1"]');
    else if (await has('[data-test="card-please"]:not(.dim):not(.chosen)')) await tap(t, '[data-test="card-please"]');
    else if (await has('[data-test^="serve-"].nudge')) {
      const id = await page.locator('[data-test^="serve-"].nudge').first().getAttribute('data-test');
      if (wrongIgnored === null) {
        // a wand that was not asked for does nothing, and is not marked wrong
        const other = id.replace(/star|heart/, 'flower');
        await tap(t, `[data-test="${other}"]`);
        await page.waitForTimeout(120);
        wrongIgnored = await page.evaluate((other) => { const w = document.querySelector(`[data-test="${other}"]`); return !!w && !w.classList.contains('settled') && !document.querySelector('.tried'); }, other);
      }
      sides.push(id.split('-')[1]);
      await tap(t, `[data-test="${id}"]`);
      await page.waitForTimeout(100);
      if (await has(`[data-test="${id}"].settled`)) served++;
    } else if (await has('[data-test^="wand-"].nudge')) await tap(t, '[data-test^="wand-"].nudge');
    await page.waitForTimeout(40);
  }
  const cues = await page.evaluate(() => window.__cues);
  const who = duo ? 'two players' : 'one player';
  ok(`bubble stall, ${who}: plays to the end and both visitors are served`, done && served === 2 && sides.join(',') === 'left,right', `(${served} served: ${sides.join(',')})`);
  ok(`bubble stall, ${who}: a wand that was not asked for does nothing`, wrongIgnored === true);
  const want = duo ? ['left Please!', 'left Thank you!', 'right Please!', 'right Thank you!'] : ['left Please!', 'left Thank you!'];
  ok(`bubble stall, ${who}: every child is invited to say please and thank you`, [...cues].sort().join('|') === want.join('|'), `(${cues.join(', ')})`);
  if (duo) await page.screenshot({ path: shots + '/check-stall.png' });
  await t.close();
}
{
  // one child playing alone: the matching wand on the other side counts, and so does the picture in the speech bubble
  const t = await open(true, { scene: 'manners', duo: false });
  const { page } = t;
  let farWorked = null, bubbleWorked = null, done = false;
  for (let i = 0; i < 1200 && !done; i++) {
    const has = async (s) => (await page.locator(s).count()) > 0;
    if (await has('[data-test="tick"]')) done = true;
    else if (await has('[data-test^="stop-"]:not(.hit)')) await tap(t, '[data-test^="stop-"]:not(.hit)');
    else if (await has('.hug-ring')) await tap(t, '[data-test="chimp-p1"]');
    else if (await has('[data-test="card-please"]:not(.dim):not(.chosen)')) await tap(t, '[data-test="card-please"]');
    else if (await has('[data-test^="serve-"].nudge')) {
      const id = await page.locator('[data-test^="serve-"].nudge').first().getAttribute('data-test');
      if (id === 'serve-left-star') {
        await tap(t, '[data-test="serve-right-star"]');
        await page.waitForTimeout(150);
        farWorked = await has('[data-test="serve-right-star"].settled');
      } else {
        await tap(t, '.want');
        await page.waitForTimeout(150);
        bubbleWorked = await has(`[data-test="${id}"].settled`);
      }
    } else if (await has('[data-test^="wand-"].nudge')) await tap(t, '[data-test^="wand-"].nudge');
    await page.waitForTimeout(40);
  }
  ok('bubble stall, one player: the matching wand from the other side counts', done && farWorked === true, `(${farWorked})`);
  ok('bubble stall: a tap on the picture in the visitor\'s speech bubble serves the right wand', done && bubbleWorked === true, `(${bubbleWorked})`);
  await t.close();
}
// ---- S. the Cosy Den: told, then listened to, picture by picture; the cloud shrinks but never goes ----
for (const duo of [false, true]) {
  const t = await open(true, { scene: 'feel', duo });
  const { page } = t;
  let toldSide = null, heardSide = null, owl = false, done = false, start = null;
  await page.evaluate(() => {
    window.__cues = [];
    new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => n.classList?.contains('say-cue') && window.__cues.push(parseFloat(n.style.left) < 640 ? 'left' : 'right')))).observe(document.body, { childList: true, subtree: true });
  });
  const cloud = () => page.evaluate(() => { const c = document.querySelector('.feel-cloud'); if (!c) return null; const m = /scale\(([\d.]+)\)/.exec(c.style.transform); return { scale: m ? Number(m[1]) : 1, opacity: c.style.opacity === '' ? 1 : Number(c.style.opacity) }; });
  for (let i = 0; i < 1200 && !done; i++) {
    const has = async (s) => (await page.locator(s).count()) > 0;
    if (await has('[data-test="tick"]')) done = true;
    else if (await has('[data-test^="stop-"]:not(.hit)')) await tap(t, '[data-test^="stop-"]:not(.hit)');
    else if (await has('.hug-ring')) await tap(t, '[data-test="chimp-p1"]');
    else if (await has('[data-test="card-tell"]:not(.dim):not(.chosen)')) { start ??= await cloud(); await tap(t, '[data-test="card-tell"]'); }
    else if (await has('[data-test^="tell-"].nudge')) {
      const at = await page.locator('[data-test^="tell-"].nudge').first().evaluate((el) => ({ x: el.offsetLeft + 65, told: el.classList.contains('told') }));
      if (at.told) heardSide = (heardSide ?? true) && at.x > 640; else toldSide = (toldSide ?? true) && at.x < 640;
      await tap(t, '[data-test^="tell-"].nudge');
    } else if (await has('[data-test="owl"].nudge')) { owl = true; await tap(t, '[data-test="owl"]'); }
    await page.waitForTimeout(40);
  }
  const end = await cloud();
  const cues = await page.evaluate(() => window.__cues);
  const who = duo ? 'two players' : 'one player';
  ok(`cosy den, ${who}: plays to the end, and Nana Owl is told as well`, done && owl && toldSide === true, `(${JSON.stringify({ done, owl, toldSide })})`);
  ok(`cosy den, ${who}: the cloud gets smaller and paler but is still there at the end`, !!start && !!end && start.scale === 1 && end.scale < 0.6 && end.scale > 0.2 && end.opacity > 0.3, `(${JSON.stringify({ start, end })})`);
  if (duo) ok('cosy den, two players: each picture that is told lands on the listener\'s side, and waits for the listener\'s tap', heardSide === true);
  ok(`cosy den, ${who}: the child whose chimp is sad is invited to say "Can I talk to you?"`, cues.join(',') === 'left', `(${cues.join(',')})`);
  await t.close();
}

// ---- T. the Sunny Window: five happy thoughts, a grown-up's choices and photos, and the mirror only when switched on ----
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABgAAAAQCAIAAACDRijCAAAAHElEQVR4nGN8FmDDQA3ARBVTRg0aNWjUoBFsEADj0AGSPHOlMQAAAABJRU5ErkJggg==', 'base64');
for (const duo of [false, true]) {
  const t = await open(true, { scene: 'smile', duo });
  await t.page.evaluate(() => {
    window.__cues = [];
    new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => n.classList?.contains('say-cue') && window.__cues.push(n.textContent)))).observe(document.body, { childList: true, subtree: true });
  });
  const r = await playSmile(t, true);
  const cues = await t.page.evaluate(() => window.__cues);
  const who = duo ? 'two players' : 'one player';
  ok(`sunny window, ${who}: five different happy thoughts, and the morning brightens as they are popped`, r.done && r.pics?.length === 5 && new Set(r.pics).size === 5 && r.pics.every((s) => s.includes('happy-')) && r.grey0 > 0.4 && r.grey1 === 0, `(${JSON.stringify({ pics: r.pics?.length, grey0: r.grey0, grey1: r.grey1 })})`);
  ok(`sunny window, ${who}: every child is invited to smile, and there is no camera mirror unless a grown-up has switched it on`, cues.length === (duo ? 2 : 1) && cues.every((c) => c.includes('Smile')) && !r.mirror, `(${cues.join(',')}; mirror ${r.mirror})`);
  await t.close();
}
{
  // a grown-up switches some pictures off and adds a photo: the photo and the pictures left on are used
  const t = await open(true, { scene: 'grownups', duo: false });
  const { page } = t;
  await page.waitForSelector('[data-test="happy-p1"]');
  for (const id of ['dj', 'hero', 'ice', 'stage', 'sub']) await page.click(`[data-test="happy-p1-${id}"]`);
  await page.setInputFiles('[data-test="photo-p1"]', { name: 'toy.png', mimeType: 'image/png', buffer: PNG });
  await page.waitForSelector('[data-test="happy-p1"] .tile.photo img', { timeout: 8000 });
  const saved = await page.evaluate(() => window.__game.save.profiles[0].happy);
  ok('grown-ups: happy things can be switched off, and a photo added (kept on the tablet)', saved.off.length === 5 && saved.photos.length === 1 && (await page.locator('[data-test="happy-p2"] .tile.on').count()) === 7);
  await page.locator('.gu').evaluate((el) => (el.scrollTop = el.scrollHeight));
  await page.screenshot({ path: shots + '/check-happy.png' });
  await page.evaluate(() => window.__game.go('smile'));
  const r = await playSmile(t, false);
  const blobs = (r.pics ?? []).filter((s) => s.startsWith('blob:')).length;
  const kept = (r.pics ?? []).filter((s) => /happy-(train|dress)\./.test(s)).length;
  ok('sunny window: the child\'s own photo and the pictures left switched on are among the five', r.done && r.pics?.length === 5 && blobs === 1 && kept === 2, `(${JSON.stringify(r.pics)})`);
  await t.close();
}
{
  // with the mirror switched on (and a pretend camera), the children see a mirror while they smile
  const cam = await chromium.launch({ ...(fs.existsSync(exe) ? { executablePath: exe } : {}), args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const context = await cam.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true, serviceWorkers: 'block', permissions: ['camera'] });
  const page = await context.newPage();
  await page.goto(base + '?fast');
  await page.waitForFunction(() => window.__scene === 'start');
  await page.evaluate(() => {
    const g = window.__game;
    g.save.setup = true;
    g.save.settings.mirror = true;
    g.save.profiles.forEach((p) => (p.met = true));
    Object.assign(g.session, { players: [g.save.profiles[0]], startedAt: Date.now(), endsAt: Date.now() + 600000, active: true, checkedIn: true });
    g.go('smile');
  });
  const centre = async (sel) => { const b = await page.locator(sel).first().boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  const r = await playSmile({ page, centre }, true);
  const after = await page.evaluate(() => !document.querySelector('[data-test="mirror"]'));
  ok('sunny window: with the mirror switched on, a round mirror shows while the child smiles, then goes', r.done && r.mirror && after, `(${JSON.stringify({ done: r.done, mirror: r.mirror, after })})`);
  await cam.close();
}
// ---- U. the treehouse list is read aloud once per session; after that only if nobody chooses ----
{
  const t = await open(false, { scene: 'hub', duo: false });
  const { page } = t;
  const said = (id) => page.evaluate((id) => window.__plays.filter((s) => s.includes(`/${id}.mp3`)).length, id);
  await page.waitForFunction(() => window.__plays.some((s) => s.includes('/hub.kind.mp3')), null, { timeout: 20000 });
  ok('treehouse: on the first visit the places are named aloud', (await said('hub.sorry')) === 1);
  await page.evaluate(() => window.__game.go('hub'));
  await page.waitForTimeout(5500);
  const early = await said('hub.sorry');
  const wiggling = await page.locator('.place.nudge').count();
  ok('treehouse: on a later visit they just wiggle after a short question', early === 1 && wiggling >= 6 && (await said('hub.where')) >= 1, `(named ${early} time, ${wiggling} wiggling)`);
  await page.waitForFunction(() => window.__plays.filter((s) => s.includes('/hub.sorry.mp3')).length >= 2, null, { timeout: 15000 }).catch(() => {});
  ok('treehouse: and are named again if nobody chooses', (await said('hub.sorry')) === 2);
  await t.close();
}
// ---- V. Stop, Hug, Choose outside the games: the strip, the mission card, the check-in, the poster and the storybook ----
{
  // the mission card: steps light one at a time with the caption hidden; the tick comes only after
  const t = await open(true, { scene: 'smile', duo: false });
  await t.page.evaluate(() => {
    window.__ev = [];
    new MutationObserver((ms) => ms.forEach((m) => {
      if (m.type === 'attributes' && m.target.matches?.('.mission .step.lit') && !m.target.dataset.seen) {
        m.target.dataset.seen = '1';
        window.__ev.push(`lit:${document.getElementById('caption').classList.contains('hidden') ? 'quiet' : 'caption'}`);
      }
      m.addedNodes.forEach((n) => n.dataset?.test === 'tick' && window.__ev.push('tick'));
    })).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  });
  const r = await playSmile(t, false);
  const ev = await t.page.evaluate(() => window.__ev);
  ok('mission card: the steps light up one at a time with no caption, and the tick appears only after them', r.done && ev.join(',') === 'lit:quiet,lit:quiet,lit:quiet,tick', `(${ev.join(',')})`);
  const strip = await t.page.evaluate(() => ({ n: document.querySelectorAll('[data-test="strip"] .st').length, lit: document.querySelectorAll('[data-test="strip"] .st.lit').length, think: !!document.querySelector('[data-test="strip"] .st-choose img.e-think') }));
  ok('strip: a game shows Stop, Hug, Choose in the corner, all lit once chosen, with the thinking face for Choose', strip.n === 3 && strip.lit === 3 && strip.think, `(${JSON.stringify(strip)})`);
  await t.close();
}
for (const duo of [false, true]) {
  // a sad chimp at the check-in gets a hug and a choice of what helps; a happy one goes straight on
  const t = await open(true, { scene: 'checkin', duo });
  const { page } = t;
  await page.evaluate(() => (window.__game.session.checkedIn = false));
  await page.waitForSelector('[data-test="feel-p1-sad"]');
  await tap(t, '[data-test="feel-p1-sad"]');
  if (duo) await tap(t, '[data-test="feel-p2-happy"]');
  let rings = 0, cards = 0, reached = false;
  for (let i = 0; i < 400 && !reached; i++) {
    reached = await page.evaluate(() => window.__scene === 'hub');
    const has = async (s) => (await page.locator(s).count()) > 0;
    if (!reached && await has('.hug-ring')) { rings = Math.max(rings, await page.locator('.hug-ring').count()); await tap(t, '[data-test="chimp-p1"]'); }
    else if (!reached && await has('[data-test="card-breath"]:not(.dim):not(.chosen)')) { cards = await page.locator('[data-test^="card-"]').count(); await tap(t, '[data-test="card-breath"]'); }
    await page.waitForTimeout(40);
  }
  ok(`check-in, ${duo ? 'two players' : 'one player'}: a sad chimp gets a hug and three good choices, and only that child is asked`, reached && rings === 1 && cards === 3, `(${JSON.stringify({ reached, rings, cards })})`);
  await t.close();
}
{
  // upstairs: the poster runs the mirror screen with a pretend camera, and the storybook replays the story; neither passes the hat
  const cam = await chromium.launch({ ...(fs.existsSync(exe) ? { executablePath: exe } : {}), args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const context = await cam.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true, serviceWorkers: 'block', permissions: ['camera'] });
  const page = await context.newPage();
  page.on('pageerror', (e) => ok('no page errors', false, e.message));
  await page.goto(base + '?fast');
  await page.waitForFunction(() => window.__scene === 'start');
  await page.evaluate(() => {
    const g = window.__game;
    g.save.setup = true;
    g.save.settings.mirror = true;
    g.save.chooser = 0;
    g.save.profiles.forEach((p) => (p.met = true));
    g.save.profiles[0].chimp = { name: 'Bongo', fur: '#3fb8af', costume: 'hero' };
    Object.assign(g.session, { players: g.save.profiles, startedAt: Date.now(), endsAt: Date.now() + 600000, active: true, checkedIn: true });
    window.__hist0 = window.__history.length;
    g.go('hub', { up: true });
  });
  const t = { page, centre: async (sel) => { const b = await page.locator(sel).first().boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; } };
  await page.waitForSelector('[data-test="place-practice"]');
  await page.waitForTimeout(1500);
  // Start watching before the tap. The first pose can already be over when
  // Playwright finishes waiting for the mirror, especially in fast mode.
  await page.evaluate(() => {
    window.__practice = { video: false, poses: [] };
    new MutationObserver(() => {
      const seen = window.__practice;
      const video = document.querySelector('[data-test="mirror"] video');
      if (video?.getBoundingClientRect().width && getComputedStyle(video).visibility === 'visible') seen.video = true;
      const pose = document.querySelector('.chimp[data-pose]')?.dataset.pose;
      if (pose && !seen.poses.includes(pose)) seen.poses.push(pose);
    }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-pose', 'class'] });
  });
  await tap(t, '[data-test="place-practice"]');
  await page.waitForFunction(() => window.__scene === 'practice', null, { timeout: 10000 });
  await page.waitForFunction(() => window.__scene === 'hub', null, { timeout: 10000 });
  const { video, poses } = await page.evaluate(() => window.__practice);
  const back = await page.evaluate(() => ({ scene: window.__scene, up: !!document.querySelector('[data-test="place-story"]'), chooser: window.__game.save.chooser, camOff: !document.querySelector('video') }));
  ok('poster: the mirror screen shows the camera, the chimps show all three steps, then it is back upstairs with the same chooser', video && poses.join(',') === 'stop,hug,choose' && back.scene === 'hub' && back.chooser === 0 && back.camOff, `(${JSON.stringify({ video, poses: [...poses], ...back })})`);
  await page.waitForSelector('[data-test="place-story"]');
  await page.waitForTimeout(1500);
  await tap(t, '[data-test="place-story"]');
  await page.waitForFunction(() => window.__scene === 'meet', null, { timeout: 10000 });
  let maker = false, asked = 0;
  for (let i = 0; i < 1500; i++) {
    const st = await page.evaluate(() => window.__scene);
    if (st !== 'meet') break;
    const has = async (s) => (await page.locator(s).count()) > 0;
    if (await has('[data-test^="fur-"]')) maker = true;
    if (await has('[data-test^="stop-"]:not(.hit)')) await tap(t, '[data-test^="stop-"]:not(.hit)');
    else if (await has('.hug-ring')) await tap(t, '.chimp.nudge');
    else if (await has('[data-test="card-ask"]:not(.dim):not(.chosen)')) { asked++; await tap(t, '[data-test="card-ask"]'); }
    else if (await has('[data-test^="kid-"].nudge')) await tap(t, '[data-test^="kid-"].nudge');
    await page.waitForTimeout(30);
  }
  const end = await page.evaluate(() => ({ scene: window.__scene, up: !!document.querySelector('[data-test="place-story"]'), look: window.__game.save.profiles[0].chimp.fur, chooser: window.__game.save.chooser }));
  ok('storybook: the story plays with Stop, Hug, Choose done on the chimp, then goes back upstairs without remaking the chimps', end.scene === 'hub' && end.up && !maker && asked === 2 && end.look === '#3fb8af' && end.chooser === 0, `(${JSON.stringify({ ...end, maker, asked })})`);
  await cam.close();
}
// ---- W. the boat in the treehouse, the Snow Party on the island, the grown-ups' switch, and the party itself ----
for (const [name, setup] of [['one player', { duo: false }], ['two players, left child choosing', { duo: true, chooser: 0 }], ['two players, right child choosing', { duo: true, chooser: 1 }]]) {
  const t = await open(false, { scene: 'hub', ...setup });
  const { page } = t;
  await page.waitForSelector('[data-test="place-island"]');
  await page.waitForTimeout(2600);
  const r = await page.evaluate(() => {
    const box = (e) => ({ l: e.offsetLeft, t: e.offsetTop, r: e.offsetLeft + e.offsetWidth, b: e.offsetTop + e.offsetHeight });
    const me = document.querySelector('[data-test="place-island"]');
    const m = box(me);
    const minis = document.querySelector('.minis');
    const lad = document.querySelector('[data-test="ladder"]');
    const mini = { l: lad.offsetLeft + minis.offsetLeft, t: lad.offsetTop + minis.offsetTop, r: lad.offsetLeft + minis.offsetLeft + minis.offsetWidth, b: lad.offsetTop + minis.offsetTop + minis.offsetHeight };
    const others = [...[...document.querySelectorAll('.place, .chimp, .grown, [data-test="ladder-art"]')].map(box), mini];
    const gap = Math.min(...others.map((o) => Math.max(o.l - m.r, m.l - o.r, o.t - m.b, m.t - o.b)));
    return { w: m.r - m.l, h: m.b - m.t, inside: m.l >= 0 && m.t >= 0 && m.r <= 1280 && m.b <= 800, gap, sparkle: !!me.querySelector('.fresh') };
  });
  ok(`boat, ${name}: it is at least 130 px, on the screen, clear of everything else, and has no sparkle`, r.w >= 130 && r.h >= 130 && r.inside && r.gap >= 8 && !r.sparkle, `(${JSON.stringify(r)})`);
  await page.screenshot({ path: `${shots}/check-hub-snow-${setup.duo ? `duo${setup.chooser}` : 'solo'}.png` });
  await tap(t, '[data-test="place-island"]');
  const sailed = await page.waitForFunction(() => window.__scene === 'island', null, { timeout: 10000 }).then(() => true, () => false);
  await page.waitForTimeout(1700);
  await tap(t, '[data-test="place-snow"]');
  const went = await page.waitForFunction(() => window.__scene === 'snow', null, { timeout: 10000 }).then(() => true, () => false);
  ok(`boat, ${name}: it sails to the island, the present there opens the party, and the turn hat is not used up`, sailed && went && (await page.evaluate(() => window.__game.save.chooser ?? null)) === (setup.chooser ?? null));
  await t.close();
}
{
  const t = await open(true, { scene: 'grownups' });
  const { page } = t;
  const spotted = await page.getByRole('button', { name: 'Said please and thank you' }).count();
  const extra = await page.locator('.gu .row button', { hasText: /present|snow/i }).count();
  ok('snow party: nothing new in the grown-ups\' "I spotted" list', spotted === 2 && extra === 0, `(${spotted}, ${extra})`);
  await page.click('[data-test="snow-switch"]');
  const off = await page.evaluate(() => JSON.parse(localStorage.getItem('chimp-treehouse-v1')).settings.snow);
  await page.evaluate(() => { Object.assign(window.__game.session, { players: window.__game.save.profiles, endsAt: Date.now() + 600000, active: true }); window.__game.go('island'); });
  await page.waitForSelector('[data-test="tale-buggy"]');
  await page.waitForTimeout(300);
  const gone = (await page.locator('[data-test="place-snow"]').count()) === 0;
  ok('snow party: a grown-up can switch it off, and then the island has no present', off === false && gone);
  await page.evaluate(() => window.__game.go('grownups'));
  await page.click('[data-test="snow-switch"]');
  await page.evaluate(() => window.__game.go('island'));
  ok('snow party: and switch it on again', await page.waitForSelector('[data-test="place-snow"]', { timeout: 5000 }).then(() => true, () => false));
  // a tablet that already has a save from before the party gets the present, and keeps its other settings
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('chimp-treehouse-v1'));
    delete s.settings.snow;
    s.settings.minutes = 20;
    localStorage.setItem('chimp-treehouse-v1', JSON.stringify(s));
  });
  await page.reload();
  await page.waitForFunction(() => window.__scene === 'start');
  const old = await page.evaluate(() => window.__game.save.settings);
  ok('snow party: an older save has it switched on, with everything else as it was', old.snow === true && old.minutes === 20);
  await t.close();
}
for (const [duo, plays] of [[false, 0], [true, 0], [true, 1]]) {
  const t = await open(true, { scene: 'start', duo });
  const { page } = t;
  await page.evaluate(({ duo, plays }) => {
    const g = window.__game;
    g.save.profiles.forEach((p) => (p.plays.snow = plays));
    window.__cues = [];
    window.__cared = 0;
    new MutationObserver((ms) => ms.forEach((m) => {
      m.addedNodes.forEach((n) => {
        if (n.classList?.contains('say-cue')) window.__cues.push(parseFloat(n.style.left) < 640 ? 'left' : 'right');
        if (n.classList?.contains('cheer-heart')) window.__cared++;
        // these are on the screen for only a moment in fast mode, so they are noted from inside the page
        if (n.classList?.contains('glum-face')) window.__sad = true;
      });
      if (m.type === 'attributes' && m.target.classList?.contains('flopped')) window.__flopped = true;
    })).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    Object.assign(g.session, { players: duo ? g.save.profiles : [g.save.profiles[0]], startedAt: Date.now(), endsAt: Date.now() + 600000, active: true, checkedIn: true });
    g.go('snow');
  }, { duo, plays });
  const lead = duo && plays % 2 ? 'p2' : 'p1';
  const friend = lead === 'p1' ? 'p2' : 'p1';
  const has = async (s) => (await page.locator(s).count()) > 0;
  let threw = false, flopped = false, sad = false, leadGift = false, friendGift = false, worn = 0, builds = 0, done = false, figure = null, bits = 0, early = null, drum = null, tries = 0;
  for (let i = 0; i < 2500 && !done; i++) {
    // what the game did, not what was tapped: a tap in the first instant of a card popping up can miss it
    ({ flopped, sad } = await page.evaluate(() => ({ flopped: !!window.__flopped, sad: !!window.__sad })));
    const ready = await has(`[data-test="gift-${friend}"].tappable`);
    if (await has('[data-test="tick"]')) done = true;
    else if (duo && !early && ready) {
      // a present tapped before its turn stays shut, and its chimp cheers instead
      // In fast mode the game can be ready while the browser is still drawing the two presents sliding
      // apart, so a place measured now may be empty, or have the other present on it, when the finger
      // lands. The game waits here until the friend's present is opened. So wait for this one to stop
      // moving with nothing on top of it, and with no present opened yet, and then touch it once.
      const at = await page.waitForFunction(({ lead, friend }) => {
        const gift = document.querySelector(`[data-test="gift-${lead}"]`);
        const shut = gift && !gift.matches('.tappable, .settled') && document.querySelector(`[data-test="gift-${friend}"].tappable`) && !document.querySelector('[data-test="mittens"], .thing[data-test="drum"]');
        if (!shut || gift.getAnimations().some((a) => a.pending || a.playState === 'running')) return null;
        const r = gift.getBoundingClientRect();
        const x = r.x + r.width / 2, y = r.y + r.height / 2;
        return r.width > 0 && r.height > 0 && gift.contains(document.elementFromPoint(x, y)) ? { x, y } : null;
      }, { lead, friend }, { polling: 'raf', timeout: 5000 }).then((h) => h.jsonValue(), (e) => { if (e.name !== 'TimeoutError') throw e; return null; });
      if (!at) early = 'the waiting present never came to rest';
      else {
        const before = await page.evaluate(() => window.__cared);
        await page.touchscreen.tap(at.x, at.y);
        early = await page.evaluate((b) => (window.__cared > b && !document.querySelector('[data-test="mittens"]') ? 'cheered' : 'nothing'), before);
      }
    } else if (ready) { friendGift = true; await tap(t, `[data-test="gift-${friend}"]`).catch(() => {}); }
    else if (await has(`[data-test="gift-${lead}"].tappable`)) { leadGift = true; await tap(t, `[data-test="gift-${lead}"]`).catch(() => {}); }
    else if (await has('[data-test^="stop-"]:not(.hit)')) {
      if (duo && !drum) {
        const before = await page.evaluate(() => window.__cared);
        await tap(t, `[data-test="chimp-${friend}"]`); // the friend shows that it cares
        await tap(t, '[data-test="drum"]'); // and so does a tap on the drum
        drum = (await page.evaluate(() => window.__cared)) - before;
      }
      await tap(t, '[data-test^="stop-"]:not(.hit)').catch(() => {});
    } else if (await has('.hug-ring')) await tap(t, `[data-test="chimp-${lead}"]`);
    else if (!flopped && (await has('[data-test="card-throw"]:not(.dim):not(.tried)'))) { threw = true; tries++; await tap(t, '[data-test="card-throw"]').catch(() => {}); }
    else if (flopped && (await has('[data-test="card-thanks"]:not(.dim):not(.chosen)'))) await tap(t, '[data-test="card-thanks"]').catch(() => {});
    else if (await has('[data-test="mittens"].tappable')) await tap(t, '[data-test="mittens"]').catch(() => {});
    else if (await has('.snow-chimp')) {
      worn = Math.max(worn, await page.locator(`[data-test="chimp-${lead}"] .mitten`).count());
      bits = Math.max(bits, await page.locator('.snow-chimp .bit.on').count());
      // taps all over the place, never on a pile: any tap on the garden builds
      if (bits < 4) { builds++; await page.touchscreen.tap(builds % 2 ? 560 : 720, 180 + (builds % 5) * 60); }
    }
    await page.waitForTimeout(30);
  }
  figure = await page.evaluate(() => ({ on: document.querySelectorAll('.snow-chimp .bit.on').length, body: document.querySelector('.snow-chimp .body')?.style.transform, head: document.querySelector('.snow-chimp .head')?.style.transform }));
  const end = await page.evaluate(() => ({ cues: window.__cues.join(','), cared: window.__cared, plays: window.__game.save.profiles.map((p) => p.plays.snow) }));
  const who = duo ? `two players, ${lead === 'p1' ? 'left' : 'right'} child's turn for the mittens` : 'one player';
  ok(`snow party, ${who}: plays to the end`, done && leadGift && friendGift === duo, `(${JSON.stringify({ done, leadGift, friendGift })})`);
  ok(`snow party, ${who}: throwing the mittens down makes Nana Owl sad, and then the child chooses again`, threw && flopped && sad, `(${JSON.stringify({ threw, tries, flopped, sad })})`);
  ok(`snow party, ${who}: only the child with the mittens is invited to say thank you`, end.cues === (lead === 'p1' ? 'left' : 'right'), `(${end.cues})`);
  if (duo) ok(`snow party, ${who}: the other child can show their chimp cares, by tapping it or the drum`, drum === 2, `(${drum})`);
  if (duo) ok(`snow party, ${who}: a present tapped before its turn stays shut, and its chimp cheers`, early === 'cheered', `(${early})`);
  ok(`snow party, ${who}: the mittens are worn, and taps anywhere build a whole snow chimp`, worn === 2 && figure.on === 4 && figure.body === 'scale(1)' && figure.head === 'scale(1)', `(${JSON.stringify({ worn, builds, ...figure })})`);
  ok(`snow party, ${who}: the play is noted, so the mittens go to the other child next time`, end.plays[0] === plays + 1, `(${end.plays})`);
  await t.close();
}
// ---- X. the island: places, and Zig and Dot remember ----
{
  const boxes = (page) => page.evaluate(() => [...document.querySelectorAll('.place, .party, .home-btn')].map((e) => ({ l: e.offsetLeft, t: e.offsetTop, r: e.offsetLeft + e.offsetWidth, b: e.offsetTop + e.offsetHeight, w: e.offsetWidth, h: e.offsetHeight, id: e.dataset.test })));
  for (const [name, past, by] of [['turns', 'turns', 'i.turns'], ['another seat', 'seat', 'i.seat']]) {
    const t = await open(false, { scene: 'start', duo: true });
    await t.page.evaluate((end) => {
      const g = window.__game;
      window.__caps = new Set();
      setInterval(() => window.__caps.add(document.querySelector('#caption').textContent), 50);
      g.save.profiles[1].tales = { buggy: { end, t: Date.now() } };
      Object.assign(g.session, { players: g.save.profiles, startedAt: Date.now(), endsAt: Date.now() + 600000, active: true, checkedIn: true });
      g.go('island');
    }, past);
    const text = past === 'turns' ? 'We take turns now' : 'We made another seat';
    const said = await t.page.waitForFunction((x) => [...window.__caps].some((c) => c.includes(x)), text, { timeout: 12000 }).then(() => true, () => false);
    const two = (await t.page.locator('.buggy.two').count()) === 1;
    const bs = (await boxes(t.page)).filter((b) => b.id !== 'home');
    const clear = bs.every((a, i) => bs.every((b, j) => i >= j || Math.max(b.l - a.r, a.l - b.r, b.t - a.b, a.t - b.b) >= 20));
    ok(`island: Zig and Dot remember "${name}", and the buggy looks the way it was left`, said && two === (past === 'seat'), `(${JSON.stringify({ said, two, by })})`);
    ok(`island (${name}): every place is at least 130 px, on the screen and at least 20 px from the next`, bs.length === 4 && bs.some(b => b.id === 'tale-show') && clear && bs.every((b) => b.w >= 130 && b.h >= 130 && b.l >= 0 && b.r <= 1280 && b.b <= 800), `(${JSON.stringify(bs)})`);
    await tap(t, '[data-test="boat-home"]');
    ok(`island (${name}): the boat goes back to the treehouse, even while somebody is talking`, await t.page.waitForFunction(() => window.__scene === 'hub', null, { timeout: 8000 }).then(() => true, () => false));
    await t.close();
  }
}
// ---- Y. the Moon Buggy, one player: both creatures are looked after in turn, and both endings work ----
await Promise.all([[false, 0, 'turns'], [false, 1, 'seat']].map(buggy));
// ---- Z. the Moon Buggy, two players: one holds and one pushes, and the jobs change sides ----
await Promise.all([[true, 0, 'seat'], [true, 1, 'turns'], [true, 2, 'turns']].map(buggy));
{
  // one finger stays down on the hand for the whole climb, while another finger taps the arrow
  const t = await open(true, { scene: 'start', duo: true });
  const { page } = t;
  await page.evaluate(() => {
    const g = window.__game;
    window.__ids = [];
    window.addEventListener('pointerup', (e) => window.__ids.push(e.pointerId), true);
    window.addEventListener('pointercancel', (e) => window.__ids.push(`cancel ${e.pointerId}`), true);
    Object.assign(g.session, { players: g.save.profiles, startedAt: Date.now(), endsAt: Date.now() + 600000, active: true, checkedIn: true });
    g.go('tale:buggy');
  });
  const has = async (s) => (await page.locator(s).count()) > 0;
  for (let i = 0; i < 900 && !(await has('[data-test="push"]')); i++) {
    if (await has('.hug-ring')) { for (const el of await page.locator('.creature').all()) { const b = await el.boundingBox().catch(() => null); if (b) await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height * 0.6); } }
    else for (const s of ['[data-test^="stop-"]:not(.hit)', '[data-test="ear"]:not(.heard)', '[data-test="card-seat"]:not(.dim)', '[data-test="seat-work"]']) if (await has(s)) { await tap(t, s).catch(() => {}); break; }
    await page.waitForTimeout(30);
  }
  await page.waitForTimeout(300);
  const hold = { ...(await t.centre('[data-test="hold"]')), id: 5 };
  const arrow = { ...(await t.centre('[data-test="push"]')), id: 9 };
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  await touch('touchStart', [hold]);
  await page.waitForTimeout(4000); // longer than a single tap steadies the ramp for
  await page.evaluate(() => (window.__ids = []));
  let pushes = 0;
  while (pushes < 12 && (await has('[data-test="push"]'))) {
    await touch('touchStart', [hold, arrow]);
    await touch('touchEnd', [arrow]); // (the finger that is listed is the one that lifts)
    pushes++;
    await page.waitForTimeout(700);
  }
  const ids = await page.evaluate(() => window.__ids);
  await touch('touchEnd', [hold]);
  ok('moon buggy: one finger can stay down on the hand for the whole climb while another taps the arrow', !(await has('[data-test="push"]')) && pushes <= 8 && new Set(ids).size === pushes, `(${pushes} pushes, lifted: ${ids})`);
  await t.close();
}
await browser.close();
