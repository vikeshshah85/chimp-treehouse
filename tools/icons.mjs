// Draws the app icons from the game's own chimp: node tools/icons.mjs (needs `npm run preview` running)
import { chromium } from 'playwright';
import fs from 'node:fs';
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-linux64/chrome-headless-shell`;
const browser = await chromium.launch(fs.existsSync(exe) ? { executablePath: exe } : {});
fs.mkdirSync('public/icons', { recursive: true });
for (const [file, px, pad] of [['icon-512.png', 512, 0], ['icon-192.png', 192, 0], ['icon-maskable-512.png', 512, 60]]) {
  const scale = px / 512;
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: scale, serviceWorkers: 'block' })).newPage();
  await page.goto('http://localhost:4173/');
  await page.waitForFunction(() => window.__scene === 'start');
  await page.evaluate((pad) => window.__game.go('icon', { pad }), pad);
  await page.waitForTimeout(700);
  await page.screenshot({ path: `public/icons/${file}`, clip: { x: 0, y: 0, width: 512, height: 512 } });
  console.log('wrote', file);
}
await browser.close();
