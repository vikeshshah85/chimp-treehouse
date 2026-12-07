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
for (const [id, [voice, raw]] of Object.entries(LINES)) {
  if (only && !id.startsWith(only)) continue;
  const v = cfg.voices[voice];
  if (!v?.id) {
    console.log(`skip ${id}: no voice set for "${voice}" in tools/voices.json`);
    continue;
  }
  const text = raw.replace(/\*/g, '');
  const stamp = crypto.createHash('sha1').update(JSON.stringify([text, v, cfg.model])).digest('hex');
  const file = `${dir}/${id}.mp3`;
  if (stamps[id] === stamp && fs.existsSync(file)) continue;
  const r = await fetch(`${api}/text-to-speech/${v.id}?output_format=mp3_44100_128`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ text, model_id: cfg.model, voice_settings: v.settings ?? cfg.settings }),
  });
  if (!r.ok) throw new Error(`${id}: HTTP ${r.status} ${await r.text()}`);
  fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
  stamps[id] = stamp;
  fs.writeFileSync(stampFile, JSON.stringify(stamps, null, 1));
  made++;
  console.log('recorded', id);
}
const have = Object.keys(LINES).filter((id) => fs.existsSync(`${dir}/${id}.mp3`));
fs.writeFileSync(`${dir}/index.json`, JSON.stringify(have));
console.log(`${made} recorded, ${have.length} of ${Object.keys(LINES).length} lines have a voice file.`);
