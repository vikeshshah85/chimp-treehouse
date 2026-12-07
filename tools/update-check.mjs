// Checks that a device holding an older saved copy moves to a newly published version by itself.
//   node tools/update-check.mjs      (builds twice and serves the result itself)
import { chromium } from 'playwright';
import { execSync, spawn } from 'node:child_process';
import fs from 'node:fs';

const build = () => execSync('npx vite build', { stdio: 'ignore' });
build();
const server = spawn('npx', ['vite', 'preview', '--port', '4174', '--strictPort'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 3500));
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-linux64/chrome-headless-shell`;
const browser = await chromium.launch(fs.existsSync(exe) ? { executablePath: exe } : {});
let pass = true;
const ok = (name, good, extra = '') => { console.log(`${good ? 'PASS' : 'FAIL'}  ${name} ${extra}`); if (!good) pass = false; };
try {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  let loads = 0;
  page.on('load', () => loads++);
  await page.goto('http://localhost:4174/');
  await page.waitForFunction(() => window.__scene === 'start');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(2500);
  const first = await page.evaluate(() => window.__build);
  ok('first visit saves the game without reloading', loads === 1, `(${loads} load)`);

  // publish a new version (the build stamp is to the minute, so wait for the minute to change)
  const wait = 61000 - (Date.now() % 60000);
  await new Promise((r) => setTimeout(r, wait));
  build();
  loads = 0;
  await page.reload();
  // the saved (old) copy opens first, then the new version takes over and the page reloads itself
  await page.waitForFunction((old) => window.__build && window.__build !== old && window.__scene === 'start', first, { timeout: 60000 }).catch(() => {});
  const second = await page.evaluate(() => window.__build);
  ok('an open game moves to the new version by itself', second !== first, `(${first} -> ${second})`);
  await page.waitForTimeout(4000);
  const settled = loads;
  await page.waitForTimeout(4000);
  ok('and then stays put (no reload loop)', loads === settled && loads <= 3, `(${loads} loads)`);
  ok('recordings listed for both chimps', await page.evaluate(async () => (await (await fetch('audio/vo/index.json')).json()).includes('s.notme.b')));
} finally {
  await browser.close();
  server.kill();
  process.exitCode = pass ? 0 : 1;
}
