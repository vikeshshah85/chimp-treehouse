// A playtester that only sees pixels and hears the voice, like a child who cannot read yet.
//
// The game runs in a real browser. Whoever plays (a person at the command line, or an AI agent)
// gets back a picture of the screen and the words that were spoken, and answers with touches:
// tap, hold, slide. Nothing else: no page structure, no hidden labels. All writing on the screen
// is turned into dots, because the player cannot read. The game's clock only runs while the
// player is waiting, listening or touching, so thinking time costs nothing.
//
// Start the server (with `npm run preview` running):
//   node tools/kid.mjs serve
// Then, from another shell:
//   node tools/kid.mjs <name> new [solo|duo] [--goal=sorry|kind|no|share|hub] [--from=hub|fresh|<scene>]
//                                 [--motor=young|older|steady] [--reader] [--seed=7]
//   node tools/kid.mjs <name> tap 640 400          touch the screen there
//   node tools/kid.mjs <name> taps 640 400 6       six quick taps, the way a small child mashes
//   node tools/kid.mjs <name> hold 640 400 2.5     keep a finger there for 2.5 seconds
//   node tools/kid.mjs <name> slide 300 500 800 500
//   node tools/kid.mjs <name> listen               wait until the voice has finished
//   node tools/kid.mjs <name> wait 3               do nothing for 3 seconds
//   node tools/kid.mjs <name> look                 just look again
//   node tools/kid.mjs <name> press 300 500 2      put finger number 2 down and leave it there
//   node tools/kid.mjs <name> release 2
//   node tools/kid.mjs <name> note "I do not know what to do"   (kept in the log for the report)
//   node tools/kid.mjs <name> end
// Several steps can go in one call, separated by commas:  tap 640 400 , listen
// Afterwards:  node tools/kid.mjs report        (reads shots/kid/*/log.jsonl)
//
// What the player cannot see is kept for the report: what each touch really landed on, and what
// was wiggling at the time. That log is never shown to the player.
import { chromium } from 'playwright';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const argv = process.argv.slice(2);
const flag = (name, def) => {
  const a = argv.find((x) => x.startsWith(`--${name}=`));
  return a ? a.slice(name.length + 3) : def;
};
const PORT = Number(flag('port', process.env.KID_PORT || 4747));
const OUT = path.resolve('shots/kid');

if (argv[0] === 'serve') await serve();
else if (argv[0] === 'report') report();
else await client();

/* ------------------------------------------------------------------ client */
async function client() {
  const [session, ...rest] = argv.filter((a) => !a.startsWith('--port='));
  if (!session || !rest.length) {
    console.log('usage: node tools/kid.mjs <name> <command> [...]   (see the top of tools/kid.mjs)');
    process.exit(2);
  }
  try {
    const r = await fetch(`http://127.0.0.1:${PORT}/run`, { method: 'POST', body: JSON.stringify({ session, argv: rest }) });
    console.log(await r.text());
  } catch (e) {
    console.log(`Cannot reach the playtest server on port ${PORT}. Start it with: node tools/kid.mjs serve\n(${e.message})`);
    process.exit(1);
  }
}

/* ------------------------------------------------------------------ server */
async function serve() {
  const base = flag('url', 'http://localhost:4173/');
  const speed = Number(flag('speed', 1)); // game seconds per real second while time is running
  const exe = process.env.CHROME_BIN || `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-linux64/chrome-headless-shell`;
  const browser = await chromium.launch(fs.existsSync(exe) ? { executablePath: exe } : {});
  fs.mkdirSync(OUT, { recursive: true });

  // how long each recorded line lasts (the files are constant bit rate, 72 kbit/s mono)
  const voDir = fileURLToPath(new URL('../public/audio/vo/', import.meta.url));
  const durations = {};
  for (const f of fs.existsSync(voDir) ? fs.readdirSync(voDir) : []) {
    if (f.endsWith('.mp3')) durations[f.slice(0, -4)] = Math.round((fs.statSync(`${voDir}/${f}`).size * 8) / 72);
  }

  // a spare page, used only to compare pictures and draw the ruler round them
  const lab = await (await browser.newContext()).newPage();
  await lab.goto('about:blank');

  const sessions = new Map();

  const server = http.createServer(async (req, res) => {
    let body = '';
    for await (const c of req) body += c;
    let out;
    try {
      const { session, argv: a } = JSON.parse(body || '{}');
      out = await enqueue(session, a);
    } catch (e) {
      out = `ERROR: ${e.message}`;
    }
    res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
    res.end(out);
  });
  server.listen(PORT, '127.0.0.1', () => console.log(`kid playtest server on ${PORT}, game at ${base}, speed ${speed}x`));

  const queues = new Map();
  function enqueue(name, a) {
    const prev = queues.get(name) ?? Promise.resolve();
    const next = prev.catch(() => {}).then(() => run(name, a));
    queues.set(name, next);
    return next;
  }

  async function run(name, a) {
    if (!/^[\w-]+$/.test(name ?? '')) throw new Error('session names use letters, numbers, - and _');
    if (a[0] === 'new') return newSession(name, a.slice(1));
    const s = sessions.get(name);
    if (!s) throw new Error(`no session called ${name}. Start one with: node tools/kid.mjs ${name} new solo --goal=sorry`);
    // split on commas into steps
    const steps = [[]];
    for (const tok of a) {
      if (tok === ',') steps.push([]);
      else if (tok.endsWith(',') && tok.length > 1) { steps.at(-1).push(tok.slice(0, -1)); steps.push([]); }
      else steps.at(-1).push(tok);
    }
    for (const st of steps.filter((x) => x.length)) {
      if (s.over || (st[0] !== 'end' && (await reachedGoal(s)))) break;
      await step(s, st);
    }
    if (a[0] === 'end') {
      const text = await observe(s);
      await s.context.close();
      sessions.delete(name);
      return `${text}\nSession closed.`;
    }
    return observe(s);
  }

  /** Has the scene we came for been played to its celebration, and are we back at the treehouse? */
  async function reachedGoal(s) {
    const hist = await s.page.evaluate(() => window.__history);
    if (s.goal === 'hub') return s.from !== 'hub' && hist.at(-1) === 'hub';
    const after = hist.slice(hist.indexOf(s.goal) + 1);
    // most places end at the disco; Share and The Little Show have an ending of their own
    const party = after.findIndex((n) => ['disco', 'recall', 'recall-share'].includes(n));
    return hist.includes(s.goal) && party >= 0 && after.lastIndexOf('hub') > party;
  }

  /* ---------- starting a session ---------- */
  async function newSession(name, a) {
    const opt = (k, d) => (a.find((x) => x.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
    const mode = a.includes('duo') ? 'duo' : 'solo';
    const goal = opt('goal', 'hub');
    const from = opt('from', 'hub');
    const reader = a.includes('--reader');
    const motorName = opt('motor', 'young');
    const seed = Number(opt('seed', 1));
    if (sessions.has(name)) await sessions.get(name).context.close().catch(() => {});

    const dir = `${OUT}/${name}`;
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });

    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true, serviceWorkers: 'block' });
    const page = await context.newPage();
    const s = {
      name, dir, context, page, mode, goal, from, reader, seed,
      motor: MOTORS[motorName] ?? MOTORS.young, rnd: mulberry(seed),
      fingers: new Map(), frame: 0, heardAt: 0, soundAt: 0, t0: 0, lastObs: 0, over: false, log: fs.createWriteStream(`${dir}/log.jsonl`),
      problems: [], pendingNotes: [], touches: [],
    };
    page.on('pageerror', (e) => s.problems.push(`pageerror: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') s.problems.push(`console: ${m.text()}`); });
    await page.clock.install();
    await page.addInitScript(inPage, { durations, reader });
    await page.goto(base);
    await page.waitForFunction(() => window.__scene === 'start');
    s.cdp = await context.newCDPSession(page);
    if (speed !== 1) {
      await s.cdp.send('Animation.enable');
      await s.cdp.send('Animation.setPlaybackRate', { playbackRate: speed });
    }

    // a grown-up has already set the tablet up, with made-up names
    await page.evaluate(({ mode, from }) => {
      const g = window.__game;
      g.save.setup = true;
      g.save.profiles[0].name = 'Finley';
      g.save.profiles[1].name = 'Poppy';
      if (from !== 'fresh') {
        g.save.profiles[0].chimp = { name: 'Bongo', fur: '#3fb8af', costume: 'hero' };
        g.save.profiles[1].chimp = { name: 'Pip', fur: '#e78bb7', costume: 'snow' };
        g.save.profiles.forEach((p) => (p.met = true));
      }
      g.persist();
    }, { mode, from });
    // stop the clock, then begin: from here on, time only moves when the player lets it
    for (let margin = 300; ; margin *= 3) {
      try {
        await page.clock.pauseAt((await page.evaluate(() => Date.now())) + margin);
        break;
      } catch (e) {
        if (margin > 30000) throw e;
      }
    }
    s.t0 = await page.evaluate(() => {
      window.__kid.heard.length = 0;
      window.__kid.sounds.length = 0;
      return Date.now();
    });
    s.lastObs = s.t0;
    await page.evaluate(({ mode, from }) => {
      const g = window.__game;
      if (from === 'fresh') return g.go('start');
      if (from === 'start') return;
      const players = mode === 'duo' ? g.save.profiles : [g.save.profiles[0]];
      Object.assign(g.session, { players, startedAt: Date.now(), endsAt: Date.now() + 15 * 60000, active: true, checkedIn: true });
      g.go(from);
    }, { mode, from });
    sessions.set(name, s);
    record(s, { ev: 'new', mode, goal, from, reader, motor: motorName, seed });
    await advance(s, 400);
    return observe(s);
  }

  /* ---------- time ---------- */
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function advance(s, ms) {
    let left = ms;
    while (left > 0) {
      const chunk = Math.min(40, left);
      const started = Date.now();
      await s.page.clock.runFor(chunk);
      left -= chunk;
      const spare = chunk / speed - (Date.now() - started);
      if (spare > 1) await sleep(spare);
    }
  }
  const gameNow = (s) => s.page.evaluate(() => Date.now());
  const ears = (s) => s.page.evaluate(() => ({ now: Date.now(), heard: window.__kid.heard, sounds: window.__kid.sounds, scene: window.__scene, history: window.__history, err: window.__sceneError || null }));

  /* ---------- touch ---------- */
  async function touch(s, type) {
    const touchPoints = [...s.fingers].map(([id, p]) => ({ x: Math.round(p.x), y: Math.round(p.y), id, radiusX: 9, radiusY: 9, force: 1 }));
    await s.cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  }
  const clampX = (x) => Math.max(2, Math.min(1278, x));
  const clampY = (y) => Math.max(2, Math.min(798, y));
  const gauss = (s) => Math.sqrt(-2 * Math.log(1 - s.rnd())) * Math.cos(2 * Math.PI * s.rnd());

  /** What is really under the finger, and what is wiggling. For the report only: the player never sees this. */
  const truth = (s, x, y) =>
    s.page.evaluate(({ x, y }) => {
      const el = document.elementFromPoint(x, y);
      const box = (e) => {
        const r = e.getBoundingClientRect();
        return { what: e.dataset?.test || String(e.className?.baseVal ?? e.className).slice(0, 40), x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) };
      };
      const owner = el?.closest?.('[data-test], .tappable, button');
      return {
        scene: window.__scene,
        hit: owner ? box(owner) : null,
        under: el ? String(el.className?.baseVal ?? el.className).slice(0, 40) || el.tagName : '',
        wiggling: [...document.querySelectorAll('.nudge, .reading')].map(box),
      };
    }, { x, y });

  /** The moment before a touch: wait the reaction time, taking two pictures a quarter of a second apart. */
  async function approach(s) {
    const m = s.motor;
    const react = m.react[0] + s.rnd() * (m.react[1] - m.react[0]);
    await advance(s, Math.max(0, react - 250));
    const a = await shot(s);
    await advance(s, 250);
    return [a, await shot(s)];
  }
  /** A quarter of a second after a touch: has the screen changed near the finger, more than it was changing anyway? */
  async function glimpse(s, before, at, since) {
    const wait = 250 - ((await gameNow(s)) - since);
    if (wait > 0) await advance(s, wait);
    const c = await shot(s);
    const seen = await lab.evaluate(reacted, { urls: [...before, c], x: at.px, y: at.py });
    s.touches.push({ t: since, x: Math.round(at.px), y: Math.round(at.py), seen });
  }

  async function down(s, finger, x, y, why) {
    const m = s.motor;
    const px = clampX(x + gauss(s) * m.jitter);
    const py = clampY(y + gauss(s) * m.jitter);
    const tr = await truth(s, px, py);
    s.fingers.set(finger, { x: px, y: py });
    const t = await gameNow(s);
    await touch(s, 'touchStart');
    record(s, { ev: 'touch', why, t: t - s.t0, aim: [x, y], landed: [Math.round(px), Math.round(py)], ...tr });
    return { px, py, t };
  }
  /** One tap: down, perhaps a little slide (small fingers slide before they lift), up. */
  async function quickTap(s, finger, x, y, why) {
    const m = s.motor;
    const at = await down(s, finger, x, y, why);
    const press = 70 + s.rnd() * 90;
    if (s.rnd() < m.slide) {
      const ang = s.rnd() * Math.PI * 2;
      const len = m.slideLen[0] + s.rnd() * (m.slideLen[1] - m.slideLen[0]);
      await advance(s, press / 2);
      await moveTo(s, finger, at.px + Math.cos(ang) * len, at.py + Math.sin(ang) * len);
      await advance(s, press / 2);
    } else await advance(s, press);
    await up(s, finger);
    return at;
  }
  async function up(s, finger) {
    if (!s.fingers.has(finger)) return;
    // for a lift, the browser wants the finger that goes up, not the ones that stay down
    const at = s.fingers.get(finger);
    s.fingers.delete(finger);
    await s.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ x: Math.round(at.x), y: Math.round(at.y), id: finger, radiusX: 9, radiusY: 9, force: 1 }] });
  }
  async function moveTo(s, finger, x, y) {
    s.fingers.set(finger, { x: clampX(x), y: clampY(y) });
    await touch(s, 'touchMove');
  }

  /* ---------- one step ---------- */
  async function step(s, st) {
    const [cmd, ...r] = st;
    const num = (i, d) => (r[i] === undefined ? d : Number(r[i]));
    const m = s.motor;
    switch (cmd) {
      case 'tap': {
        const [x, y, finger] = [num(0), num(1), num(2, 1)];
        if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error('tap needs x and y, for example: tap 640 400');
        const before = await approach(s);
        const at = await quickTap(s, finger, x, y, 'tap');
        await glimpse(s, before, at, at.t);
        break;
      }
      case 'taps': {
        // a small child mashing: several quick taps in the same place, about three a second
        const [x, y, n, finger] = [num(0), num(1), Math.min(20, Math.max(1, num(2, 5))), num(3, 1)];
        if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error('taps needs x, y and how many, for example: taps 640 400 6');
        const before = await approach(s);
        const first = await quickTap(s, finger, x, y, 'taps');
        await glimpse(s, before, first, first.t);
        for (let i = 1; i < n; i++) {
          await advance(s, 120 + s.rnd() * 160);
          await quickTap(s, finger, x, y, 'taps');
        }
        break;
      }
      case 'hold': {
        const [x, y, secs, finger] = [num(0), num(1), num(2, 2), num(3, 1)];
        if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error('hold needs x and y, for example: hold 640 400 2.5');
        const before = await approach(s);
        const at = await down(s, finger, x, y, `hold ${secs}s`);
        const total = Math.min(15, Math.max(0.3, secs)) * 1000;
        await glimpse(s, before, at, at.t);
        await advance(s, Math.max(0, total - ((await gameNow(s)) - at.t)));
        await up(s, finger);
        break;
      }
      case 'slide': {
        const [x1, y1, x2, y2, secs, finger] = [num(0), num(1), num(2), num(3), num(4, 0.8), num(5, 1)];
        if (![x1, y1, x2, y2].every(Number.isFinite)) throw new Error('slide needs four numbers: slide x1 y1 x2 y2');
        await approach(s);
        const { px, py } = await down(s, finger, x1, y1, 'slide');
        const n = 10;
        for (let i = 1; i <= n; i++) {
          await advance(s, (secs * 1000) / n);
          await moveTo(s, finger, px + ((x2 - x1) * i) / n + gauss(s) * m.jitter * 0.3, py + ((y2 - y1) * i) / n + gauss(s) * m.jitter * 0.3);
        }
        await up(s, finger);
        break;
      }
      case 'press': {
        const [x, y, finger] = [num(0), num(1), num(2, 1)];
        if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error('press needs x and y');
        const before = await approach(s);
        const at = await down(s, finger, x, y, 'press');
        await glimpse(s, before, at, at.t);
        break;
      }
      case 'release':
        await up(s, num(0, 1));
        break;
      case 'wait':
        record(s, { ev: 'wait', secs: num(0, 2) });
        await advance(s, Math.min(30, Math.max(0.1, num(0, 2))) * 1000);
        break;
      case 'listen': {
        // wait until nobody has spoken for a moment, or a long time has gone by
        const max = Math.min(30, num(0, 14)) * 1000;
        const started = await gameNow(s);
        for (;;) {
          await advance(s, 200);
          const e = await ears(s);
          const last = e.heard.at(-1);
          const end = last ? (last.cutAt ?? last.t + last.dur) : 0;
          if (e.now - end > 900 || e.now - started > max) break;
        }
        record(s, { ev: 'listen', secs: ((await gameNow(s)) - started) / 1000 });
        break;
      }
      case 'look':
        break;
      case 'note':
        s.pendingNotes.push(r.join(' '));
        record(s, { ev: 'note', text: r.join(' '), t: (await gameNow(s)) - s.t0 });
        break;
      case 'end':
        for (const f of [...s.fingers.keys()]) await up(s, f);
        s.over = true;
        break;
      default:
        throw new Error(`unknown command "${cmd}". Use tap, hold, slide, press, release, listen, wait, look, note or end.`);
    }
  }

  /* ---------- what the player sees and hears ---------- */
  const shot = async (s) => `data:image/jpeg;base64,${(await s.cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 82 })).data}`;

  async function observe(s) {
    // look for a moment: five pictures over about a second show what is moving
    // (the game's wiggle rests for half of each second, so a shorter look can miss it)
    const shots = [await shot(s)];
    for (let i = 0; i < 4; i++) {
      await advance(s, 290);
      shots.push(await shot(s));
    }
    const { url, moving } = await lab.evaluate(compare, shots);
    const file = `${s.dir}/look-${String(++s.frame).padStart(3, '0')}.jpg`;
    fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));

    const e = await ears(s);
    const lines = [];
    const clock = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}`;
    lines.push(`[play time ${clock(e.now - s.t0)}, ${((e.now - s.lastObs) / 1000).toFixed(1)}s since you last looked]`);

    // voices
    const fresh = e.heard.slice(s.heardAt);
    // a line that was still being said last time is carried on, not repeated from the start
    const said = [];
    if (s.carry && s.carry.until > s.lastObs) fresh.unshift({ ...s.carry.line, carried: true });
    s.carry = null;
    for (const h of fresh) {
      const stop = Math.min(h.cutAt ?? Infinity, h.t + h.dur, e.now);
      const frac = Math.max(0, Math.min(1, (stop - h.t) / h.dur));
      const words = h.text.split(/\s+/);
      const from = h.carried ? Math.floor(words.length * Math.max(0, Math.min(1, (s.lastObs - h.t) / h.dur))) : 0;
      const upto = Math.max(from, Math.round(words.length * frac));
      const part = words.slice(from, upto).join(' ');
      const whole = upto >= words.length;
      const tail = whole ? '' : h.cutAt && h.cutAt <= e.now ? ' — (the voice stopped there)' : ' … (still talking)';
      if (!whole && !h.cutAt) s.carry = { line: h, until: h.t + h.dur };
      if (part) said.push(`  ${WHO[h.voice] ?? 'a voice'}: "${h.carried && from > 0 ? '…' : ''}${part}"${tail}`);
      if (!h.carried) record(s, { ev: 'heard', t: h.t - s.t0, voice: h.voice, text: h.text, recorded: h.recorded, frac: Number(frac.toFixed(2)), cut: !!h.cutAt });
    }
    s.heardAt = e.heard.length;
    lines.push(said.length ? `YOU HEARD:\n${said.join('\n')}` : 'YOU HEARD: nothing new');

    // sounds
    const snd = describeSounds(e.sounds.slice(s.soundAt));
    for (const g of snd) record(s, { ev: 'sound', t: g.t - s.t0, what: g.what, n: g.n });
    s.soundAt = e.sounds.length;
    if (snd.length) lines.push(`SOUNDS: ${snd.map((g) => g.what).join(', then ')}`);

    // straight after each touch: a sound, or a change where the finger was?
    if (s.touches.length) {
      // a sound counts as an answer only if it is more than was already playing (music, for one)
      const count = (a, b) => e.sounds.filter((x) => x.t >= a && x.t <= b).length;
      const fx = s.touches.map((t) => ({ ...t, sound: count(t.t - 20, t.t + 250) > count(t.t - 290, t.t - 21) }));
      for (const f of fx) record(s, { ev: 'answer', t: f.t - s.t0, seen: f.seen, sound: f.sound });
      lines.push(`RIGHT AFTER YOUR TOUCH:\n${fx.map((f) => `  at (${f.x}, ${f.y}): ${f.seen && f.sound ? 'it made a sound and something changed there' : f.seen ? 'something changed there, with no sound' : f.sound ? 'it made a sound, but nothing changed there' : 'nothing happened'}`).join('\n')}`);
      s.touches = [];
    }

    // movement
    if (moving.length) lines.push(`MOVING ON THE SCREEN (outlined in pink in the picture):\n${moving.map((m) => `  ${m.strong ? 'wiggling a lot' : 'moving a little'} around (${m.cx}, ${m.cy}), about ${m.w} wide and ${m.h} tall`).join('\n')}`);
    else lines.push('MOVING ON THE SCREEN: nothing much');
    if (s.fingers.size) lines.push(`FINGERS STILL DOWN: ${[...s.fingers].map(([id, p]) => `finger ${id} at (${Math.round(p.x)}, ${Math.round(p.y)})`).join(', ')}`);
    lines.push(`PICTURE: ${file}`);

    // has the goal been reached? (a grown-up calling time; not something the game shows)
    const back = await reachedGoal(s);
    if (e.err) lines.push('(The game has broken. A grown-up takes the tablet. Stop here.)');
    if (back && !s.over) {
      s.over = true;
      lines.push('A GROWN-UP SAYS: "That is enough for now, well done." Stop playing here and write up what happened.');
    } else if (e.now - s.t0 > 14 * 60000 && !s.over) {
      s.over = true;
      lines.push('A GROWN-UP SAYS: "Time is up." Stop playing here and write up what happened.');
    }
    record(s, { ev: 'look', t: e.now - s.t0, scene: e.scene, file: path.basename(file), moving, err: e.err, over: s.over, problems: s.problems.splice(0) });
    s.lastObs = e.now;
    return lines.join('\n');
  }

  function record(s, obj) {
    s.log.write(`${JSON.stringify(obj)}\n`);
  }

  process.on('SIGINT', async () => { await browser.close(); process.exit(0); });
  process.on('SIGTERM', async () => { await browser.close(); process.exit(0); });
}

/* ------------------------------------------------------------------ pieces */
const WHO = {
  nar: 'the storyteller',
  chimp: 'a chimp voice',
  friend: 'another chimp voice',
  keeper: 'a kind old voice',
  v1: 'a slow, deep voice',
  v2: 'a small, quick voice',
  v3: 'a croaky voice',
};

// how steady the hand is: aim wobble (stage px), chance and length of a slide, time to react (ms)
const MOTORS = {
  young: { jitter: 16, slide: 0.6, slideLen: [6, 28], react: [600, 1200] },
  older: { jitter: 9, slide: 0.3, slideLen: [4, 16], react: [400, 800] },
  steady: { jitter: 0, slide: 0, slideLen: [0, 0], react: [300, 300] },
};

function mulberry(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Turn a run of synthesised notes and noises into the few words a listener would use. */
function describeSounds(list) {
  const evs = list.map((e) => ({ ...e, at: e.t + (e.at || 0) * 1000 })).sort((x, y) => x.at - y.at);
  const groups = [];
  for (const e of evs) {
    const g = groups.at(-1);
    if (g && e.at - g.end < 380) { g.items.push(e); g.end = e.at; }
    else groups.push({ t: e.at, end: e.at, items: [e] });
  }
  return groups.map((g) => {
    const tones = g.items.filter((i) => i.k === 'tone' && i.f.length);
    const noises = g.items.filter((i) => i.k === 'noise').length;
    const span = g.end - g.t;
    let what;
    if (g.items.length > 14 || span > 4000) what = 'music playing';
    else if (!tones.length) what = 'a soft whoosh';
    else {
      const first = tones[0].f[0];
      const lastTone = tones.at(-1);
      const last = lastTone.to ?? lastTone.f.at(-1);
      const one = tones.length === 1;
      const rising = one ? (tones[0].to ?? first) > first * 1.15 : last > first * 1.12;
      const falling = one ? (tones[0].to ?? first) < first * 0.87 : last < first * 0.9;
      if (noises && tones.length >= 3) what = 'a soft tumbling sound';
      else if (noises) what = 'a soft click';
      else if (tones.length >= 3) what = rising ? 'a happy rising jingle' : falling ? 'a slow falling tune (a bit sad)' : 'a little tune';
      else if (tones.length === 2) what = falling ? 'two notes going down' : rising ? 'two notes going up' : 'two notes';
      else what = first < 140 ? 'a low thump' : rising ? 'a short rising pop' : falling ? 'a short falling plop' : 'a short blip';
    }
    return { t: g.t, n: g.items.length, what };
  });
}

/** Runs inside the game page before the game starts. */
function inPage({ durations, reader }) {
  const K = (window.__kid = { heard: [], sounds: [], pending: null });
  const cut = () => {
    const last = K.heard[K.heard.length - 1];
    if (last && !last.cutAt && Date.now() < last.t + last.dur) last.cutAt = Date.now();
  };
  // recorded voices: nothing is played, but each line lasts as long as its recording, on the game's clock
  window.Audio = class {
    constructor(src) { this.src = src || ''; this.onended = null; this.onerror = null; this.timer = 0; }
    play() {
      const id = decodeURIComponent(this.src.split('/').pop().replace(/\.mp3$/, ''));
      const dur = durations[id] ?? 1500;
      K.pending = { id, dur };
      this.timer = setTimeout(() => this.onended && this.onended(), dur);
      return Promise.resolve();
    }
    pause() { clearTimeout(this.timer); cut(); }
  };
  // lines with no recording fall back to the tablet's voice: here, a silent stand-in of the usual length
  const synth = { speaking: false, pending: false, getVoices: () => [], speak() {}, cancel: cut, onvoiceschanged: null };
  try {
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, get: () => synth });
  } catch { /* keep the real one */ }
  if (!window.SpeechSynthesisUtterance) window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };

  // every spoken line also sets the caption, so that is where the words are picked up
  new MutationObserver((ms) => {
    const cap = document.getElementById('caption');
    if (!cap || !ms.some((m) => m.target === cap && m.type === 'childList' && m.addedNodes.length)) return;
    const text = cap.textContent.trim();
    if (!text) return;
    const p = K.pending;
    K.pending = null;
    K.heard.push({ t: Date.now(), text, voice: (cap.className.match(/v-(\w+)/) || [])[1] || 'nar', dur: p ? p.dur : 700 + text.length * 75, recorded: !!p });
  }).observe(document, { subtree: true, childList: true });

  // sound effects are synthesised: note each one as it is asked for
  const AC = window.AudioContext || window.webkitAudioContext;
  if (AC) {
    const osc = AC.prototype.createOscillator;
    AC.prototype.createOscillator = function () {
      const o = osc.call(this);
      const rec = { t: Date.now(), k: 'tone', f: [], at: 0 };
      K.sounds.push(rec);
      const set = o.frequency.setValueAtTime.bind(o.frequency);
      const ramp = o.frequency.exponentialRampToValueAtTime.bind(o.frequency);
      o.frequency.setValueAtTime = (v, t) => { rec.f.push(v); rec.at = Math.max(0, t - this.currentTime); return set(v, t); };
      o.frequency.exponentialRampToValueAtTime = (v, t) => { rec.to = v; return ramp(v, t); };
      return o;
    };
    const buf = AC.prototype.createBufferSource;
    AC.prototype.createBufferSource = function () {
      K.sounds.push({ t: Date.now(), k: 'noise', f: [], at: 0 });
      return buf.call(this);
    };
  }

  // the player cannot read: all writing becomes rows of dots
  if (!reader) {
    const add = () => {
      const st = document.createElement('style');
      st.textContent = '#stage, #stage * { -webkit-text-security: disc !important; }';
      document.head.append(st);
    };
    if (document.head) add();
    else document.addEventListener('DOMContentLoaded', add);
  }
}

/** Runs in the spare page: did the screen near the finger change after the touch, more than it was changing before? */
async function reacted({ urls, x, y }) {
  const S = 4, R = 180;
  const x0 = Math.max(0, Math.round(x - R)), y0 = Math.max(0, Math.round(y - R));
  const w = Math.floor(Math.min(1280 - x0, 2 * R) / S), h = Math.floor(Math.min(800 - y0, 2 * R) / S);
  const px = await Promise.all(urls.map(async (u) => {
    const b = await createImageBitmap(await (await fetch(u)).blob());
    const c = new OffscreenCanvas(w, h);
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(b, x0, y0, w * S, h * S, 0, 0, w, h);
    return g.getImageData(0, 0, w, h).data;
  }));
  const hard = (p, q) => {
    let n = 0;
    for (let i = 0; i < w * h; i++) if ((Math.abs(p[i * 4] - q[i * 4]) + Math.abs(p[i * 4 + 1] - q[i * 4 + 1]) + Math.abs(p[i * 4 + 2] - q[i * 4 + 2])) / 3 > 40) n++;
    return n;
  };
  const before = hard(px[0], px[1]);
  const after = hard(px[1], px[2]);
  return after >= 25 && after > before * 1.6;
}

/** Runs in the spare page: finds what moved between the pictures, and draws a ruler round the last one. */
async function compare(urls) {
  const W = 1280, H = 800, S = 4, w = W / S, h = H / S, G = 34;
  const bmps = await Promise.all(urls.map(async (u) => createImageBitmap(await (await fetch(u)).blob())));
  const small = bmps.map((b) => {
    const c = new OffscreenCanvas(w, h);
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(b, 0, 0, w, h);
    return x.getImageData(0, 0, w, h).data;
  });
  const diff = new Float32Array(w * h);
  for (let k = 1; k < small.length; k++) {
    const p = small[k - 1], q = small[k];
    for (let i = 0; i < w * h; i++) {
      const d = (Math.abs(p[i * 4] - q[i * 4]) + Math.abs(p[i * 4 + 1] - q[i * 4 + 1]) + Math.abs(p[i * 4 + 2] - q[i * 4 + 2])) / 3;
      if (d > diff[i]) diff[i] = d;
    }
  }
  const TH = 10;
  const seen = new Uint8Array(w * h);
  const boxes = [];
  for (let i = 0; i < w * h; i++) {
    if (seen[i] || diff[i] < TH) continue;
    // flood fill, joining cells up to two apart so the outline of one wiggling thing stays one thing
    let x0 = w, y0 = h, x1 = 0, y1 = 0, n = 0, sum = 0, hard = 0;
    const stack = [i];
    seen[i] = 1;
    while (stack.length) {
      const j = stack.pop();
      const x = j % w, y = (j - x) / w;
      n++; sum += diff[j]; if (diff[j] > 50) hard++;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const k = ny * w + nx;
        if (!seen[k] && diff[k] >= TH) { seen[k] = 1; stack.push(k); }
      }
    }
    if (n >= 16) boxes.push({ x: x0 * S, y: y0 * S, w: (x1 - x0 + 1) * S, h: (y1 - y0 + 1) * S, n, hard, mean: sum / n });
  }
  boxes.sort((a, b) => b.hard - a.hard || b.n - a.n);
  const within = (a, b) => a.x >= b.x - 8 && a.y >= b.y - 8 && a.x + a.w <= b.x + b.w + 8 && a.y + a.h <= b.y + b.h + 8;
  const kept = boxes.filter((b, i) => !boxes.some((o, j) => j !== i && within(b, o) && (o.w * o.h > b.w * b.h || (o.w * o.h === b.w * b.h && j < i))));
  const moving = kept.slice(0, 6).map((b) => ({ cx: Math.round(b.x + b.w / 2), cy: Math.round(b.y + b.h / 2), w: b.w, h: b.h, strong: b.hard >= 40, n: b.n, hard: b.hard, mean: Math.round(b.mean), x: b.x, y: b.y }));

  const c = new OffscreenCanvas(W + G, H + G);
  const g = c.getContext('2d');
  g.fillStyle = '#111';
  g.fillRect(0, 0, W + G, H + G);
  g.drawImage(bmps[bmps.length - 1], G, G);
  g.font = 'bold 15px sans-serif';
  g.fillStyle = '#fff';
  g.strokeStyle = '#fff';
  g.lineWidth = 2;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let x = 0; x <= W; x += 100) {
    g.beginPath(); g.moveTo(G + x, G - 8); g.lineTo(G + x, G); g.stroke();
    if (x > 0 && x < W) g.fillText(String(x), G + x, G / 2 - 3);
  }
  for (let y = 0; y <= H; y += 100) {
    g.beginPath(); g.moveTo(G - 8, G + y); g.lineTo(G, G + y); g.stroke();
    if (y > 0 && y < H) { g.save(); g.translate(G / 2 - 3, G + y); g.rotate(-Math.PI / 2); g.fillText(String(y), 0, 0); g.restore(); }
  }
  for (const m of moving.filter((b) => b.strong)) {
    g.setLineDash([12, 8]);
    g.lineWidth = 5; g.strokeStyle = '#fff';
    g.strokeRect(G + m.x - 8, G + m.y - 8, m.w + 16, m.h + 16);
    g.lineWidth = 3; g.strokeStyle = '#ff2fa8';
    g.strokeRect(G + m.x - 8, G + m.y - 8, m.w + 16, m.h + 16);
  }
  const blob = await c.convertToBlob({ type: 'image/jpeg', quality: 0.8 });
  const url = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(blob); });
  return { url, moving: moving.map(({ x, y, ...rest }) => rest) };
}

/* ------------------------------------------------------------------ report */
function report() {
  const names = fs.existsSync(OUT) ? fs.readdirSync(OUT).filter((n) => fs.existsSync(`${OUT}/${n}/log.jsonl`)).sort() : [];
  const all = [];
  for (const name of names) {
    const evs = fs.readFileSync(`${OUT}/${name}/log.jsonl`, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
    const meta = evs.find((e) => e.ev === 'new') ?? {};
    const touches = evs.filter((e) => e.ev === 'touch');
    const sounds = evs.filter((e) => e.ev === 'sound');
    const heard = evs.filter((e) => e.ev === 'heard');
    const looks = evs.filter((e) => e.ev === 'look');
    const inside = (p, b, pad = 0) => p[0] >= b.x - pad && p[0] <= b.x + b.w + pad && p[1] >= b.y - pad && p[1] <= b.y + b.h + pad;
    const dist = (p, b) => Math.hypot(Math.max(b.x - p[0], 0, p[0] - b.x - b.w), Math.max(b.y - p[1], 0, p[1] - b.y - b.h));
    const rows = touches.map((t) => {
      const onWiggle = t.wiggling.some((b) => inside(t.landed, b));
      const near = t.wiggling.length ? Math.round(Math.min(...t.wiggling.map((b) => dist(t.landed, b)))) : null;
      const ans = evs.find((e) => e.ev === 'answer' && e.t === t.t);
      const answered = ans ? ans.seen || ans.sound : sounds.some((s) => s.t >= t.t - 20 && s.t <= t.t + 220);
      return { t: t.t, scene: t.scene, why: t.why, aim: t.aim, landed: t.landed, hit: t.hit?.what ?? '', hitSize: t.hit ? [t.hit.w, t.hit.h] : null, wiggling: t.wiggling.map((b) => b.what), onWiggle, near, answered };
    });
    // the same line heard again and again means the child was not getting anywhere
    const repeats = {};
    for (const h of heard) repeats[h.text] = (repeats[h.text] ?? 0) + 1;
    const byScene = {};
    for (const r of rows) {
      const b = (byScene[r.scene] ??= { touches: 0, onTarget: 0, nearMiss: 0, nowhere: 0, silent: 0 });
      b.touches++;
      if (r.hit) b.onTarget++;
      else if (r.near !== null && r.near <= 60) b.nearMiss++;
      else b.nowhere++;
      if (r.hit && !r.answered) b.silent++;
    }
    const scenes = [];
    for (const l of looks) if (scenes.at(-1)?.scene !== l.scene) scenes.push({ scene: l.scene, from: l.t }); else scenes.at(-1).to = l.t;
    all.push({
      name, ...meta,
      minutes: Number(((looks.at(-1)?.t ?? 0) / 60000).toFixed(1)),
      finished: looks.some((l) => l.over) && !looks.some((l) => l.err),
      error: looks.find((l) => l.err)?.err ?? null,
      problems: [...new Set(looks.flatMap((l) => l.problems ?? []))],
      scenes: scenes.map((s) => ({ scene: s.scene, secs: Math.round(((s.to ?? s.from) - s.from) / 1000) })),
      byScene,
      repeated: Object.entries(repeats).filter(([, n]) => n >= 3).map(([text, n]) => ({ text, n })),
      unrecorded: [...new Set(heard.filter((h) => !h.recorded).map((h) => h.text))],
      notes: evs.filter((e) => e.ev === 'note').map((e) => ({ t: Math.round(e.t / 1000), text: e.text })),
      touches: rows,
    });
  }
  fs.writeFileSync(`${OUT}/summary.json`, JSON.stringify(all, null, 1));
  for (const r of all) {
    console.log(`\n== ${r.name} (${r.mode}, goal ${r.goal}, ${r.motor} hand${r.reader ? ', can read' : ''}) ${r.minutes} min, ${r.finished ? 'finished' : 'NOT finished'}${r.error ? ' ERROR' : ''}`);
    for (const [scene, b] of Object.entries(r.byScene)) console.log(`   ${scene.padEnd(8)} touches ${String(b.touches).padStart(3)}  on something ${String(b.onTarget).padStart(3)}  near miss ${b.nearMiss}  on nothing ${b.nowhere}  no sound ${b.silent}`);
    for (const x of r.repeated) console.log(`   heard ${x.n} times: "${x.text}"`);
    if (r.unrecorded.length) console.log(`   ${r.unrecorded.length} lines with no recording`);
    for (const p of r.problems) console.log(`   problem: ${p}`);
  }
  console.log(`\nFull detail: ${OUT}/summary.json`);
}
