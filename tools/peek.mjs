// Jump straight to a scene and photograph it in real time: node tools/peek.mjs <scene> [ms] [duo]
import { chromium } from 'playwright';
import fs from 'node:fs';
const [sceneName = 'gallery', ms = '1500', who = 'solo'] = process.argv.slice(2);
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-linux64/chrome-headless-shell`;
const browser = await chromium.launch(fs.existsSync(exe) ? { executablePath: exe } : {});
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true, serviceWorkers: 'block' })).newPage();
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto('http://localhost:4173/');
await page.waitForFunction(() => window.__scene === 'start');
const names = [process.env.NAME1 || 'Finley', process.env.NAME2 || 'Poppy'];
await page.evaluate(({ sceneName, who, names }) => {
  const g = window.__game;
  g.save.setup = true;
  g.save.profiles[0].name = names[0]; g.save.profiles[1].name = names[1];
  g.save.profiles[0].chimp = { name: 'Bongo', fur: '#3fb8af', costume: 'hero' };
  g.save.profiles[1].chimp = { name: 'Pip', fur: '#e78bb7', costume: 'snow' };
  g.save.profiles.forEach((p) => (p.met = true));
  const players = who === 'duo' ? g.save.profiles : [g.save.profiles[0]];
  Object.assign(g.session, { players, startedAt: Date.now(), endsAt: Date.now() + 600000, active: true, checkedIn: true });
  g.go(sceneName);
}, { sceneName, who, names });
await page.waitForTimeout(Number(ms));
fs.mkdirSync('shots', { recursive: true });
await page.screenshot({ path: `shots/peek-${sceneName}.png` });
await browser.close();
