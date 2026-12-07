// Records every spoken line with ElevenLabs and saves it into public/audio/vo.
//   ELEVENLABS_API_KEY=... node tools/gen-voice.mjs --list     (show the voices on the account)
//   ELEVENLABS_API_KEY=... node tools/gen-voice.mjs            (record new or changed lines)
// The key can also live in a .env file next to package.json (never committed).
// Which voice plays which character is set in tools/voices.json (and tools/voices.local.json for private ids).
import { transform } from 'esbuild';
import crypto from 'node:crypto';
import fs from 'node:fs';

if (fs.existsSync('.env')) {
  for (const line of fs.readFileSync('.env', 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.+?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
const key = process.env.ELEVENLABS_API_KEY;
if (!key) {
  console.error('Set ELEVENLABS_API_KEY (in the environment or a .env file) first.');
  process.exit(1);
}
const api = 'https://api.elevenlabs.io/v1';
const headers = { 'xi-api-key': key, 'content-type': 'application/json' };

if (process.argv.includes('--list')) {
  const r = await fetch(`${api}/voices`, { headers });
  if (!r.ok) throw new Error(`voices: HTTP ${r.status} ${await r.text()}`);
  for (const v of (await r.json()).voices) console.log(v.voice_id, '|', v.name, '|', Object.values(v.labels ?? {}).join(', '));
  process.exit(0);
}

const cfg = JSON.parse(fs.readFileSync('tools/voices.json', 'utf8'));
// Personal voice ids (such as a cloned voice) live in tools/voices.local.json, which is never committed.
if (fs.existsSync('tools/voices.local.json')) {
  const local = JSON.parse(fs.readFileSync('tools/voices.local.json', 'utf8'));
  Object.assign(cfg, { ...local, voices: { ...cfg.voices, ...local.voices } });
}
const { code } = await transform(fs.readFileSync('src/content/lines.ts', 'utf8'), { loader: 'ts', format: 'esm' });
const { LINES } = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);

const dir = 'public/audio/vo';
fs.mkdirSync(dir, { recursive: true });
const stampFile = `${dir}/stamps.json`;
const stamps = fs.existsSync(stampFile) ? JSON.parse(fs.readFileSync(stampFile, 'utf8')) : {};
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7);

let made = 0;
const jobs = [];
for (const [id, [voice, raw]] of Object.entries(LINES)) {
  // each child's chimp has its own voice, so chimp lines are recorded twice: id.a and id.b
  if (voice === 'chimp' || voice === 'friend') jobs.push([`${id}.a`, 'chimpA', raw], [`${id}.b`, 'chimpB', raw]);
  else jobs.push([id, voice, raw]);
}
const dry = process.argv.includes('--dry');
let chars = 0;
for (const [file, voice, raw] of jobs) {
  if (only && !file.startsWith(only)) continue;
  const v = cfg.voices[voice];
  if (!v?.id) {
    console.log(`skip ${file}: no voice set for "${voice}"`);
    continue;
  }
  const text = raw.replace(/\*/g, '');
  const stamp = crypto.createHash('sha1').update(JSON.stringify([text, v.id, v.settings ?? cfg.settings, cfg.model])).digest('hex');
  const out = `${dir}/${file}.mp3`;
  if (stamps[file] === stamp && fs.existsSync(out)) continue;
  chars += text.length;
  if (dry) continue;
  const r = await fetch(`${api}/text-to-speech/${v.id}?output_format=mp3_44100_128`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ text, model_id: cfg.model, voice_settings: v.settings ?? cfg.settings }),
  });
  if (!r.ok) throw new Error(`${file}: HTTP ${r.status} ${await r.text()}`);
  fs.writeFileSync(out, Buffer.from(await r.arrayBuffer()));
  stamps[file] = stamp;
  fs.writeFileSync(stampFile, JSON.stringify(stamps, null, 1));
  made++;
  console.log('recorded', file);
}
if (dry) console.log(`dry run: ${chars} characters would be recorded`);
// remove recordings whose line no longer exists
const wanted = new Set(jobs.map((j) => j[0]));
for (const f of fs.readdirSync(dir)) {
  if (f.endsWith('.mp3') && !wanted.has(f.slice(0, -4))) fs.unlinkSync(`${dir}/${f}`);
}
const have = [...wanted].filter((f) => fs.existsSync(`${dir}/${f}.mp3`));
fs.writeFileSync(`${dir}/index.json`, JSON.stringify(have));
console.log(`${made} recorded, ${have.length} of ${wanted.size} recordings present.`);
