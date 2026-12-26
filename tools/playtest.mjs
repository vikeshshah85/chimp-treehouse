// Plays the whole game through with real touch taps, like a child would, and takes screenshots.
// Usage: node tools/playtest.mjs [solo|duo] [--bad] [--slow] [--places=sorry,snow,tale:buggy] [--url=http://localhost:4173/]
import { chromium } from 'playwright';
import fs from 'node:fs';

const args = process.argv.slice(2);
const mode = args.find((a) => a === 'solo' || a === 'duo') ?? 'solo';
const bad = args.includes('--bad');
const slow = args.includes('--slow');
const base = args.find((a) => a.startsWith('--url='))?.slice(6) ?? process.env.GAME_URL ?? 'http://localhost:4173/';
const PLACES = ['sorry', 'kind', 'no', 'share', 'try', 'job', 'ask', 'manners', 'feel', 'smile', 'snow', 'tale:buggy', 'tale:show'];
// part of the round can be played on its own, so several parts can run side by side
const part = args.find((a) => a.startsWith('--places='))?.slice(9);
const places = part ? part.split(',') : PLACES;
const tag = `${mode}${bad ? '-bad' : ''}${part ? `-${places[0].replace(':', '-')}` : ''}`;
const dir = `shots/${tag}`;
if (!args.includes('--noshots')) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
}

const exe = process.env.CHROME_BIN || `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-linux64/chrome-headless-shell`;
const browser = await chromium.launch(fs.existsSync(exe) ? { executablePath: exe } : {});
const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true, serviceWorkers: 'block' });
const page = await context.newPage();
const problems = [];
page.on('console', (m) => { if (m.type() === 'error') problems.push(`console: ${m.text()}`); });
page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
page.on('requestfailed', (r) => problems.push(`request failed: ${r.url()}`));
page.on('response', (r) => { if (r.status() >= 400) problems.push(`HTTP ${r.status()}: ${r.url()}`); });

await page.goto(base + (slow ? '' : '?fast'));
await page.waitForFunction(() => window.__scene === 'start');
let shot = 0;
const noShots = args.includes('--noshots');
const snap = async (label) => {
  if (noShots) return;
  const n = String(++shot).padStart(3, '0');
  await page.screenshot({ path: `${dir}/${n}-${label}.png` });
};
const scene = () => page.evaluate(() => window.__scene);

/** Find what a child would tap next. Returns its centre, and whether something is covering it. */
const nextTarget = (prefer) =>
  page.evaluate((prefer) => {
    const vis = (el) => {
      const r = el.getBoundingClientRect();
      return r.width > 4 && r.height > 4 && getComputedStyle(el).visibility !== 'hidden' && getComputedStyle(el).opacity !== '0';
    };
    const q = (sel) => [...document.querySelectorAll(sel)].filter(vis);
    let list = [];
    for (const sel of prefer) {
      list = q(sel);
      if (list.length) break;
    }
    if (!list.length) list = q('[data-test="gate-right"]');
    if (!list.length) list = q('.nudge');
    if (!list.length) return null;
    const el = list[0];
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const top = document.elementFromPoint(x, y);
    const covered = !(top && (top === el || el.contains(top) || top.contains(el)));
    return { x, y, w: el.offsetWidth || Math.round(r.width), h: el.offsetHeight || Math.round(r.height), covered, what: el.dataset.test || el.className, by: covered && top ? top.dataset?.test || top.getAttribute?.('class') || top.tagName + ' in ' + (top.closest('[data-test]')?.dataset.test || top.parentElement?.getAttribute('class')) : '' };
  }, prefer);

const seenCovered = new Set();
let lastKind = '';
let traceN = 0;
let lastScene = '';
const wrongTapped = new Set();
const sizes = new Map(); // smallest size seen for each kind of thing a child taps
async function act(prefer = []) {
  const t = await nextTarget(prefer);
  if (!t) return false;
  // photograph every new kind of thing the child is asked to do, once things have settled
  const kind = `${await scene()}:${String(t.what).split(/[-\s]/)[0]}`;
  if (kind !== lastKind) {
    lastKind = kind;
    await page.waitForTimeout(200);
    await snap(kind.replace(/[^a-z:]/gi, '').replaceAll(':', '-'));
  }
  if (t.covered && !seenCovered.has(t.what + t.by)) {
    seenCovered.add(t.what + t.by);
    problems.push(`covered: "${t.what}" is under "${t.by}" in scene ${await scene()}`);
  }
  if (process.env.TRACE && ++traceN % 60 === 0) console.log('trace', await scene(), t.what, Math.round(t.x), Math.round(t.y), t.covered ? 'covered by ' + t.by : '');
  lastScene = await scene();
  {
    const key = `${lastScene}:${String(t.what).replace(/-(p1|p2)\b/, '').replace(/-\d+$/, '').split(' ')[0]}`;
    const prev = sizes.get(key);
    if (!prev || t.w * t.h < prev.w * prev.h) sizes.set(key, { w: t.w, h: t.h });
  }
  if (/card-(hide|play|push|stay|later|alone|grab|keep|throw|pull)/.test(String(t.what))) wrongTapped.add(lastScene);
  await page.touchscreen.tap(t.x, t.y);
  return true;
}

/** Keep tapping until the scene changes to one of `until`, or we get stuck. */
async function playUntil(until, prefer = [], label = '') {
  let idle = 0;
  let steps = 0;
  const started = await scene();
  const from = await page.evaluate(() => window.__history.length);
  for (;;) {
    const s = await scene();
    // scenes can flash past between looks, so check everything visited since we started
    const hit = await page.evaluate(({ from, until }) => window.__history.slice(from).find((n) => until.includes(n)), { from, until });
    if (hit) return hit;
    const err = await page.evaluate(() => window.__sceneError);
    if (err) throw new Error(`scene error: ${err}`);
    const did = await act(typeof prefer === 'function' ? prefer(steps) : prefer);
    steps++;
    if (did) idle = 0;
    else idle++;
    if (idle > (slow ? 600 : 260)) {
      await snap(`${s}-STUCK`);
      throw new Error(`stuck in scene ${s} after ${steps} steps`);
    }
    await page.waitForTimeout(slow ? 250 : 40);
  }
}

/**
 * The endings of Share and The Little Show run on their own clock, at normal speed even with ?fast.
 * Tap what is there, about twice a second, until they land; then hands off, and they go home by
 * themselves. With --bad, offer the wrong thing first.
 */
async function playEnding(place, from) {
  const key = { share: 'share', 'tale:show': 'show' }[place];
  const t0 = Date.now();
  let offered = false;
  while ((await scene()).startsWith('recall')) {
    if (Date.now() - t0 > 90000) throw new Error(`the ending of ${place} never finished`);
    const err = await page.evaluate(() => window.__sceneError);
    if (err) throw new Error(`scene error: ${err}`);
    const s = await page.evaluate(() => ({ ...document.querySelector('[data-test="recall"]')?.dataset }));
    const wrong = bad && !offered && s.wish;
    if (s.phase === 'answer') offered = true;
    const id = {
      pause: 'zig', plan: 'zig', muddle: 'nib', hog: 'nib', first: 'drum', back: 'cart',
      ask: s.kind === 'share' ? 'cart' : s.open === 'true' ? 'watch' : '',
      answer: (s.wish === 'play') !== !!wrong ? 'stick' : 'cushion',
      offer: s.open === 'true' ? 'watch' : '', jam: 'drum', bounce: 'nib', beats: s.beats?.length % 2 ? 'right' : 'left',
    }[s.phase];
    if (id) await act([`[data-test="rc-${id}"]`]);
    await page.waitForTimeout(450);
  }
  const seen = await page.evaluate((from) => ({ history: window.__history.slice(from), memory: window.__game.save.recall?.groups?.[window.__game.session.players.length === 2 ? 'both' : 'p1'] }), from);
  if (seen.history.includes('disco')) throw new Error(`${place} went to the disco as well`);
  if (!(seen.memory?.[key] >= 1)) throw new Error(`${place} did not remember its ending`);
  await page.waitForFunction(() => window.__scene === 'hub');
}

try {
  // first run: grown-up set-up
  await playUntil(['grownups'], ['[data-test="play"]']);
  await page.fill('[data-test="name-p1"]', 'Finley');
  await page.fill('[data-test="name-p2"]', 'Poppy');
  await snap('grownups');
  await page.click('[data-test="gu-close"]');
  await playUntil(['who'], ['[data-test="play"]']);
  await playUntil(['meet'], [mode === 'duo' ? '[data-test="who-both"]' : '[data-test="who-p1"]']);
  // meet your chimp: try a colour, a costume and a name, then tick
  await playUntil(['checkin'], (n) => (n % 3 === 2 ? ['[data-test^="tick-"]'] : ['[data-test^="kid-"].nudge', n % 3 ? '[data-test^="fur-"],[data-test^="cos-"],[data-test^="name-"]' : '[data-test$="-4"],[data-test$="-dj"],[data-test$="-3"]']));
  await playUntil(['hub'], ['[data-test^="feel-"]:not(.dim):not(.chosen)']);
  const fresh = ':not(.dim):not(.chosen):not(.tried)';
  const good = [`[data-test="card-${mode === 'duo' ? 'pocket' : 'shadow'}"]${fresh}`, `[data-test="card-sorry"]${fresh}`, `[data-test="card-help"]${fresh}`, `[data-test="card-wait"]${fresh}`, `[data-test="card-try"]${fresh}`, `[data-test="card-now"]${fresh}`, `[data-test="card-ask"]${fresh}`, `[data-test="card-please"]${fresh}`, `[data-test="card-tell"]${fresh}`, `[data-test="card-think"]${fresh}`, `[data-test="card-thanks"]${fresh}`, `[data-test="card-${mode === 'duo' ? 'seat' : 'turns'}"]${fresh}`];
  const wrong = [`[data-test="card-hide"]${fresh}`, `[data-test="card-play"]${fresh}`, `[data-test="card-push"]${fresh}`, `[data-test="card-stay"]${fresh}`, `[data-test="card-later"]${fresh}`, `[data-test="card-alone"]${fresh}`, `[data-test="card-grab"]${fresh}`, `[data-test="card-keep"]${fresh}`, `[data-test="card-throw"]${fresh}`, `[data-test="card-pull"]${fresh}`];
  // with --bad, pick the chimp's unhelpful idea once in each scene, then the helpful one
  const common = () => ['[data-test^="rock-"]', '[data-test^="listen-"]', '[data-test^="cue-"]', '[data-test^="dance-"] .nudge', '[data-test^="stop-"]:not(.hit)', '[data-test="heart"]', '[data-test="hat"]', '[data-test^="toot-"]', '[data-test^="gift-"].tappable', '[data-test="mittens"].tappable', '[data-test="ear"]:not(.heard)', '[data-test="seat-work"].nudge', ...(Date.now() % 3 ? ['[data-test="push"]'] : ['[data-test="hold"]']), '[data-test^="go-"]', ...(bad && !wrongTapped.has(lastScene) ? wrong : []), ...good, '.card:not(.dim):not(.chosen):not(.tried)'];
  for (const place of places) {
    // a place that is not on this floor is up the ladder
    // (and the party and the story are a boat trip away)
    const sails = place === 'snow' || place.startsWith('tale:');
    if (sails) await playUntil(['island'], ['[data-test="place-island"]', '[data-test="ladder"]']);
    await playUntil([place], [`[data-test="${place.startsWith('tale:') ? place.replace(':', '-') : `place-${place}`}"]`, ...(sails ? [] : ['[data-test="ladder"]'])]);
    const ending = { share: 'recall-share', 'tale:show': 'recall' }[place];
    const from = await page.evaluate(() => window.__history.length);
    await playUntil([ending ?? 'disco'], common, `-${place}`);
    if (ending) await playEnding(place, from);
    else await page.waitForFunction(() => window.__scene === 'hub');
  }
  // The local toy deliberately has no island button and never awards tale credit.
  if (!part && ['localhost', '127.0.0.1'].includes(new URL(base).hostname)) {
    await page.evaluate(() => window.__game.go('show'));
    for (const id of mode === 'duo' ? ['crab','fish'] : ['fish','crab'])
      await page.locator(`[data-test="${id}"]`).tap();
    await page.waitForSelector('canvas[data-phase="caught"]');
    await page.locator('[data-test="home"]').tap();
    await page.waitForFunction(() => window.__scene === 'hub');
    console.log('OK: Little Show', mode);
  }
  // time is up: the ending
  await page.evaluate(() => (window.__game.session.endsAt = Date.now() - 1));
  await playUntil(['ending'], []);
  await playUntil(['start'], common);
  await page.waitForTimeout(300);
  await snap('locked');
  const save = await page.evaluate(() => JSON.parse(localStorage.getItem('chimp-treehouse-v1')));
  console.log('plays:', JSON.stringify(save.profiles.map((p) => p.plays)), 'locked:', save.lockedUntil > Date.now(), 'plans:', JSON.stringify(save.profiles.map((p) => p.plans.map((x) => x.plan))));
  // grown-ups: spot a habit, wake the chimps, and check the celebration
  console.log('OK: played through', tag);
} catch (e) {
  console.log('FAILED:', e.message);
  process.exitCode = 1;
}
if (args.includes('--sizes')) {
  console.log('tap targets (stage px, smallest seen):');
  for (const [k, v] of [...sizes].sort()) console.log(`  ${Math.min(v.w, v.h) < 120 ? 'SMALL' : 'ok   '} ${k} ${v.w}x${v.h}`);
}
console.log(problems.length ? `problems (${problems.length}):\n  ${[...new Set(problems)].join('\n  ')}` : 'no problems logged');
await browser.close();
