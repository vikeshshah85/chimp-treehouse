// Runs tools/checks.mjs in parts, several at a time: each lettered section is independent of the others.
//   node tools/run-checks.mjs            every section
//   node tools/run-checks.mjs W X        only these
//   --jobs=3                             how many at once
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const src = fs.readFileSync('tools/checks.mjs', 'utf8');
const parts = src.split(/^(?=\/\/ ---- [A-Z]\. )/m);
const head = parts.shift();
const letter = (p) => p.match(/^\/\/ ---- ([A-Z])\. /)[1];
const want = process.argv.slice(2).filter((a) => /^[A-Z]$/.test(a));
const jobs = Number((process.argv.find((a) => a.startsWith('--jobs=')) ?? '--jobs=3').slice(7));
const end = 'await browser.close();';
const queue = parts.filter((p) => !want.length || want.includes(letter(p))).map((p) => [letter(p), head + p.replace(end, '') + `\n${end}\n`]);
let pass = 0;
const fails = [];
const run = ([id, code]) => new Promise((res) => {
  const file = `tools/.check-${id}.mjs`;
  fs.writeFileSync(file, code);
  const t0 = Date.now();
  let out = '';
  const p = spawn('node', [file]);
  p.stdout.on('data', (d) => (out += d));
  p.stderr.on('data', (d) => (out += d));
  p.on('close', (c) => {
    fs.unlinkSync(file);
    const lines = out.split('\n');
    pass += lines.filter((l) => l.startsWith('PASS')).length;
    const bad = lines.filter((l) => l && !l.startsWith('PASS'));
    if (c || bad.length) fails.push(`${id}: ${bad.join('\n   ') || `exit ${c}`}`);
    console.log(`${id} ${c || bad.length ? 'PROBLEM' : 'ok'} ${Math.round((Date.now() - t0) / 1000)}s`);
    res();
  });
});
await Promise.all(Array.from({ length: jobs }, async () => { while (queue.length) await run(queue.shift()); }));
console.log(`${pass} passed`);
if (fails.length) { console.log(`PROBLEMS\n${fails.join('\n')}`); process.exitCode = 1; }
