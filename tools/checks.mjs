// Focused checks that the play-through does not cover. Needs `npm run preview` running.
import { chromium } from 'playwright';
import fs from 'node:fs';
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-linux64/chrome-headless-shell`;
const browser = await chromium.launch(fs.existsSync(exe) ? { executablePath: exe } : {});
const results = [];
const ok = (name, pass, extra = '') => { const line = `${pass ? 'PASS' : 'FAIL'}  ${name} ${extra}`; results.push(line); console.log(line); if (!pass) process.exitCode = 1; };

async function open(fast, setup) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true, serviceWorkers: 'block' });
  const page = await context.newPage();
  page.on('pageerror', (e) => ok('no page errors', false, e.message));
  await page.goto('http://localhost:4173/' + (fast ? '?fast' : ''));
  await page.waitForFunction(() => window.__scene === 'start');
  await page.evaluate((setup) => {
    const g = window.__game;
    const names = ['Finley', 'Poppy'];
    g.save.setup = true;
    g.save.profiles[0].name = names[0]; g.save.profiles[1].name = names[1];
    g.save.profiles.forEach((p) => (p.met = true));
    if (setup.locked) g.save.lockedUntil = Date.now() + 3600_000;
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
  await page.screenshot({ path: 'shots/check-grownups.png' });
  await page.locator('.gu').evaluate((el) => (el.scrollTop = 520));
  await page.screenshot({ path: 'shots/check-grownups2.png' });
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
  await page.screenshot({ path: 'shots/check-hug-done.png' });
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
await browser.close();
