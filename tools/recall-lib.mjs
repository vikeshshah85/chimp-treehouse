// Shared by the recall tools: serves a finished build on loopback, opens pages, taps like a finger.
// They test whatever `npm run build` made last. All of these are optional:
//   --dist=../other/folder   or RECALL_DIST    a build somewhere else (from the game folder)
//   --port=14174             or RECALL_PORT    the first port to try
//   --lanes=5                or RECALL_LANES   how many pages at once, when several tools run side by side
//   --shots=folder           or RECALL_SHOTS   where contact sheets go (otherwise shots/)
import { chromium } from 'playwright';
import { preview } from 'vite';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const game = fileURLToPath(new URL('..', import.meta.url));
const option = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) || process.env[`RECALL_${name.toUpperCase()}`];
/** Whatever else was typed: parts of the names of the cases to run. */
export const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
export const dist = path.resolve(game, option('dist') || 'dist');
export const evidence = path.resolve(game, option('shots') || 'shots');
export let base = '';
/** The same build under a name that is not this machine's, which is how the published game sees itself. */
export let published = '';

export async function open() {
  if (!fs.existsSync(path.join(dist, 'index.html'))) {
    console.error(`No build in ${dist}. Run: npm run build`);
    process.exit(1);
  }
  const server = await preview({
    root: game, logLevel: 'error',
    build: { outDir: dist },
    preview: { host: '127.0.0.1', port: Number(option('port')) || 14174, strictPort: false },
  });
  const { port } = server.httpServer.address();
  base = `http://127.0.0.1:${port}/`;
  // browsers lead any .localhost name back here and trust it enough for offline play, but the game does not know it
  published = `http://treehouse.localhost:${port}/`;
  const browser = await chromium.launch(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {});
  const problems = [];
  /** speech: every line lasts this many seconds (the browser here has no voice of its own); null leaves the game's own estimate */
  async function player(name, url, { viewport = { width: 1280, height: 800 }, save, speech = null, synthetic = false, at = base, offline = false } = {}) {
    const context = await browser.newContext({ viewport, hasTouch: true, serviceWorkers: offline ? 'allow' : 'block' });
    // Lines that have a recording play it, for as long as it lasts. `synthetic` hides the recordings, so that
    // every line really does take `speech` seconds, and cuts() sees each one that is cut short.
    if (synthetic) await context.route('**/audio/vo/index.json', (r) => r.fulfill({ json: [] }));
    const page = await context.newPage();
    page.setDefaultTimeout(45000);
    page.on('pageerror', (e) => problems.push(`${name}: ${e.message}`));
    page.on('console', (m) => m.type() === 'error' && problems.push(`${name}: ${m.text()}`));
    page.on('request', (r) => { if (/^https?:/.test(r.url()) && !r.url().startsWith(at)) problems.push(`${name}: left the machine, ${r.url()}`); });
    await page.addInitScript(({ save, speech }) => {
      if (save && !sessionStorage.getItem('seeded')) {
        sessionStorage.setItem('seeded', '1');
        for (const [k, v] of Object.entries(save)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
      }
      if (speech === null) return;
      const voice = { lang: 'en-GB', localService: true, name: 'test' };
      let now = null;
      const synth = {
        speaking: false, pending: false, onvoiceschanged: null, getVoices: () => [voice],
        speak(u) { this.speaking = true; now = u; u.timer = setTimeout(() => { this.speaking = false; now = null; u.onend?.(); }, speech * 1000); },
        cancel() { if (now) { clearTimeout(now.timer); window.__cuts = (window.__cuts ?? 0) + 1; (window.__cutLines ??= []).push(now.text); } this.speaking = false; now = null; },
      };
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, get: () => synth });
      window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
    }, { save, speech });
    await page.goto(at + url);
    // the scene is on, and if it is one of the endings its picture is up
    await page.waitForFunction((ending) => window.__scene && (!ending || document.querySelector('[data-test=recall]')?.dataset.phase), at === base && url.includes('#recall'));
    const me = {
      name, page, context,
      state: () => page.evaluate(() => ({ ...(document.querySelector('[data-test=recall]')?.dataset ?? {}), scene: window.__scene })),
      wait: (ms) => page.waitForTimeout(ms),
      phase: (p) => page.waitForFunction((p) => p.split('|').includes(document.querySelector('[data-test=recall]')?.dataset.phase), p, { polling: 'raf' }),
      until: (scene) => page.waitForFunction((s) => window.__scene === s, scene, { polling: 'raf', timeout: 90000 }),
      box: (id) => page.evaluate((id) => {
        const r = document.querySelector(`[data-test="rc-${id}"]`)?.getBoundingClientRect();
        return r && r.width ? { x: r.x, y: r.y, w: r.width, h: r.height } : null;
      }, id),
      async tap(id) {
        const r = await me.box(id);
        if (!r) return false;
        await page.touchscreen.tap(r.x + r.w / 2, r.y + r.h / 2);
        return true;
      },
      scene: () => page.evaluate(() => window.__scene),
      error: () => page.evaluate(() => window.__sceneError ?? null),
      cuts: () => page.evaluate(() => window.__cutLines ?? []),
    };
    return me;
  }
  const close = async () => {
    await browser.close();
    await new Promise((r) => server.httpServer.close(r));
  };
  return { browser, player, problems, close };
}

/**
 * Runs named cases side by side, one lane for each core but one (at most ten). Every page also keeps
 * an eye on its own clock: if the machine was too busy to draw at full speed, the timings of that
 * case cannot be trusted, and it says so.
 */
export async function runAll(cases, player, defaults = {}) {
  const todo = Object.entries(cases).filter(([n]) => !only.length || only.some((o) => n.includes(o)));
  const lanes = Number(option('lanes')) || Math.max(2, Math.min(10, os.cpus().length - 1)), t0 = Date.now(), total = todo.length;
  let bad = 0;
  await Promise.all(Array.from({ length: lanes }, async () => {
    for (let c; (c = todo.shift());) {
      const [name, [url, run, opts]] = c;
      const p = await player(name, url, { ...defaults, ...opts });
      await p.page.evaluate(() => {
        let last = performance.now();
        window.__late = 0;
        const tick = (now) => { window.__late += Math.max(0, now - last - 80); last = now; requestAnimationFrame(tick); };
        requestAnimationFrame(tick);
      }).catch(() => {});
      let line;
      try {
        const got = await run(p);
        line = `PASS ${name}${typeof got === 'number' ? ` · ${got.toFixed(1)}s` : ''}`;
      } catch (e) {
        bad++;
        line = `FAIL ${name}: ${e.message.split('\n').slice(0, 4).join(' ')} · ${JSON.stringify(await p.state().catch(() => null))} ${(await p.error().catch(() => '')) ?? ''}`;
      }
      const late = await p.page.evaluate(() => window.__late ?? 0).catch(() => 0);
      console.log(line + (late > 700 ? ` · clock ${(late / 1000).toFixed(1)}s behind, timing not reliable` : ''));
      await p.context.close();
    }
  }));
  console.log(`${total - bad} of ${total} passed in ${((Date.now() - t0) / 1000).toFixed(0)}s, ${lanes} lanes`);
  return bad;
}

/** Play a whole game the quick way, tapping whatever is asked for. `each` runs before every tap. */
export async function through(p, until, each) {
  const list = ['[data-test^="rock-"]', '[data-test^="listen-"]', '[data-test^="cue-"]', '[data-test^="dance-"] .nudge', '[data-test^="stop-"]:not(.hit)', '[data-test="hat"]', '[data-test^="toot-"]',
    '[data-test="card-shadow"]:not(.dim):not(.chosen)', '[data-test="card-wait"]:not(.dim):not(.chosen)', '.nudge'];
  const t0 = Date.now();
  while (!until.includes(await p.scene())) {
    if (Date.now() - t0 > 80000) throw new Error(`stuck in ${await p.scene()}`);
    await each?.();
    const at = await p.page.evaluate((list) => {
      for (const sel of list) for (const el of document.querySelectorAll(sel)) {
        const r = el.getBoundingClientRect();
        if (r.width > 4 && getComputedStyle(el).opacity !== '0') return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      }
      return null;
    }, list);
    if (at) await p.page.touchscreen.tap(at.x, at.y);
    await p.wait(45);
  }
}

/** Nobody touches anything. The game must also never talk over itself. */
export async function idle(p) {
  const t0 = Date.now();
  await p.until('hub');
  const s = (Date.now() - t0) / 1000, cuts = await p.cuts();
  if (cuts.length) throw new Error(`a line was cut short with nobody touching: ${cuts}`);
  return s;
}
/** Tap one place about three times a second until the ending is over; returns how long it all took. */
export async function mash(p, id) {
  const t0 = Date.now(), here = await p.scene();
  while ((await p.scene()) === here && Date.now() - t0 < 75000) {
    if (!(await p.tap(id))) await p.wait(80);
    await p.wait(330);
    if (['rest', 'sun'].includes((await p.state()).phase)) break; // tapping on would (rightly) keep them there
  }
  await p.until('hub');
  return (Date.now() - t0) / 1000;
}
/**
 * Two eager children, each on their own side. For each, the longest stretch in which nothing they did
 * changed anything. `want` says what that side would reach for in a given state.
 */
export async function gaps(p, want) {
  const sign = (s) => ['phase', 'lit', 'open', 'wish', 'held', 'extra', 'cart', 'tries', 'mind'].map((k) => s[k]).join('|');
  const last = [Date.now(), Date.now()], worst = [0, 0], where = ['', ''];
  for (;;) {
    for (const side of [0, 1]) {
      const s = await p.state();
      if (!s.phase || ['land', 'rest', 'sun'].includes(s.phase)) return { host: worst[0] / 1000, guest: worst[1] / 1000, where };
      const id = want(side, s);
      if (id) {
        await p.tap(id);
        if (sign(await p.state()) !== sign(s)) {
          const gap = Date.now() - last[side];
          if (gap > worst[side]) { worst[side] = gap; where[side] = s.phase; }
          last[side] = Date.now();
        }
      }
      await p.wait(140);
    }
  }
}

export const snapper = (p, shots) => async (label) => {
  shots.push({ label, data: (await p.page.screenshot({ type: 'jpeg', quality: 78 })).toString('base64') });
};
/** Lays pictures out on one sheet, three across, each with its label. */
export async function sheet(browser, file, shots, w = 560) {
  fs.mkdirSync(evidence, { recursive: true });
  const page = await browser.newPage({ viewport: { width: w * 3, height: 100 } });
  await page.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(3,${w}px);background:#111;color:#fff;font:15px sans-serif">${shots
    .map((s) => `<figure style="margin:0"><img style="display:block;width:${w}px" src="data:image/jpeg;base64,${s.data}"><figcaption style="padding:3px 8px">${s.label}</figcaption></figure>`).join('')}</body>`);
  await page.screenshot({ path: path.join(evidence, file), fullPage: true, type: 'jpeg', quality: 80 });
  await page.close();
}
