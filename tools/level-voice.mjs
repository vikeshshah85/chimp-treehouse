// Brings every recording to the same loudness (so no voice is suddenly louder than another)
// and shrinks the files to mono. Run after tools/gen-voice.mjs; safe to run again.
//   node tools/level-voice.mjs
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';

const dir = 'public/audio/vo';
const stampFile = `${dir}/stamps.json`;
const stamps = fs.existsSync(stampFile) ? JSON.parse(fs.readFileSync(stampFile, 'utf8')) : {};
const TARGET = -19; // LUFS, a comfortable speaking level on a tablet
// raise a voice by some semitones and keep most of its pace, so a small creature sounds small
const raise = (semis) => {
  if (!semis) return '';
  const r = 2 ** (semis / 12);
  return `asetrate=${Math.round(44100 * r)},aresample=44100,atempo=${(0.97 / r).toFixed(4)},`;
};
let done = 0;
const report = [];
for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.mp3')).sort()) {
  const id = f.slice(0, -4);
  const path = `${dir}/${f}`;
  if (stamps[`level:${id}`] !== stamps[id]) {
    // measure, then apply one fixed gain so the voice itself is not altered
    const probe = spawnSync('ffmpeg', ['-hide_banner', '-i', path, '-af', `loudnorm=I=${TARGET}:TP=-1.5:LRA=11:print_format=json`, '-f', 'null', '-'], { encoding: 'utf8' });
    const m = probe.stderr.match(/\{[\s\S]*\}\s*$/);
    const measured = m ? Number(JSON.parse(m[0]).input_i) : NaN;
    const gain = Number.isFinite(measured) ? Math.max(-12, Math.min(12, TARGET - measured)) : 0;
    const tmp = `${path}.tmp.mp3`;
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', path, '-af', `${raise(stamps[`pitch:${id}`])}volume=${gain.toFixed(2)}dB,alimiter=limit=0.89`, '-ac', '1', '-b:a', '72k', tmp]);
    fs.renameSync(tmp, path);
    stamps[`level:${id}`] = stamps[id];
    done++;
  }
  const info = spawnSync('ffmpeg', ['-hide_banner', '-i', path], { encoding: 'utf8' }).stderr;
  const d = info.match(/Duration: (\d+):(\d+):([\d.]+)/);
  const secs = d ? Number(d[1]) * 3600 + Number(d[2]) * 60 + Number(d[3]) : 0;
  report.push([id, secs]);
}
fs.writeFileSync(stampFile, JSON.stringify(stamps, null, 1));
console.log(`${done} levelled, ${report.length} recordings, ${report.reduce((t, r) => t + r[1], 0).toFixed(0)} seconds in all.`);
if (process.argv.includes('--report')) for (const [id, secs] of report) console.log(secs.toFixed(2), id);
