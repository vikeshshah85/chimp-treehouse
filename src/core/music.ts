import { audio, out } from './sfx';

/**
 * Quiet music and the sound of the sea, for the island. The voice always comes first: whenever a
 * line is spoken the music drops to about a quarter, and comes back when it has finished.
 */
const LEVEL = 0.16;
const LOW = 0.25; // about -12 dB
const files = new Map<string, Promise<AudioBuffer | null>>();
let bus: GainNode | null = null;
let duckNode: GainNode | null = null;
let stops: (() => void)[] = [];
let playing = '';
let turn = 0;
let speaking = 0;

function load(name: string) {
  let f = files.get(name);
  if (!f) {
    f = fetch(`audio/music/${name}.mp3`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((b) => audio().decodeAudioData(b))
      .catch(() => null);
    files.set(name, f);
  }
  return f;
}

/** Slow waves: soft noise that swells and fades. */
function sea(into: AudioNode) {
  const ac = audio();
  const buf = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const low = ac.createBiquadFilter();
  low.type = 'lowpass';
  low.frequency.value = 520;
  const g = ac.createGain();
  g.gain.value = 0.14;
  const swell = ac.createOscillator();
  swell.frequency.value = 0.11;
  const depth = ac.createGain();
  depth.gain.value = 0.09;
  swell.connect(depth).connect(g.gain);
  src.connect(low).connect(g).connect(into);
  src.start();
  swell.start();
  stops.push(() => { src.stop(); swell.stop(); });
}

/** Start a track, looping. Asking for the one that is already playing leaves it alone. */
export function startMusic(name: string) {
  if (playing === name) return;
  stopMusic();
  playing = name;
  const mine = ++turn;
  const ac = audio();
  bus = ac.createGain();
  bus.gain.setValueAtTime(0.0001, ac.currentTime);
  bus.gain.exponentialRampToValueAtTime(1, ac.currentTime + 1.5);
  duckNode = ac.createGain();
  duckNode.gain.value = speaking ? LOW : 1;
  bus.connect(duckNode).connect(out());
  sea(bus);
  const into = bus;
  void load(name).then((buf) => {
    if (!buf || mine !== turn) return;
    const src = ac.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const g = ac.createGain();
    g.gain.value = LEVEL;
    src.connect(g).connect(into);
    src.start();
    stops.push(() => src.stop());
  });
}

export function stopMusic() {
  if (!playing) return;
  playing = '';
  turn++;
  const old = bus;
  const ends = stops;
  bus = duckNode = null;
  stops = [];
  if (!old) return;
  const t = audio().currentTime;
  old.gain.cancelScheduledValues(t);
  old.gain.setValueAtTime(Math.max(0.0001, old.gain.value), t);
  old.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
  setTimeout(() => {
    ends.forEach((f) => { try { f(); } catch { /* already stopped */ } });
    old.disconnect();
  }, 800);
}

/** Called by the voice: down while a line is spoken, back up a moment after it ends. */
export function duck(on: boolean) {
  speaking = Math.max(0, speaking + (on ? 1 : -1));
  if (!duckNode) return;
  const t = audio().currentTime;
  duckNode.gain.cancelScheduledValues(t);
  duckNode.gain.setTargetAtTime(speaking ? LOW : 1, t, speaking ? 0.08 : 0.3);
}

/** For the checks. */
export const musicNow = () => ({ playing, speaking, level: duckNode?.gain.value ?? 0 });
