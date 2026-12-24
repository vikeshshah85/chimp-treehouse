/** All sound effects are synthesised, so the game ships no sound files of its own. */
let actx: AudioContext | null = null;
let master: GainNode | null = null;

export function audio(): AudioContext {
  if (!actx) {
    actx = new (window.AudioContext || (window as any).webkitAudioContext)();
    master = actx.createGain();
    master.gain.value = 0.9;
    master.connect(actx.destination);
  }
  return actx;
}
export function out(): GainNode {
  audio();
  return master!;
}
export function unlockAudio() {
  const a = audio();
  if (a.state !== 'running') a.resume().catch(() => {});
}

interface Tone { f: number; to?: number; d: number; type?: OscillatorType; v?: number; at?: number; a?: number }
function tone({ f, to, d, type = 'sine', v = 0.25, at = 0, a = 0.01 }: Tone) {
  const ac = audio();
  const t = ac.currentTime + at;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g).connect(out());
  o.start(t);
  o.stop(t + d + 0.05);
}

let noiseBuf: AudioBuffer | null = null;
function noise(d: number, v = 0.2, freq = 1200, at = 0, type: BiquadFilterType = 'lowpass') {
  const ac = audio();
  if (!noiseBuf) {
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const ch = noiseBuf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
  }
  const t = ac.currentTime + at;
  const s = ac.createBufferSource();
  s.buffer = noiseBuf;
  const fl = ac.createBiquadFilter();
  fl.type = type;
  fl.frequency.value = freq;
  const g = ac.createGain();
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  s.connect(fl).connect(g).connect(out());
  s.start(t);
  s.stop(t + d + 0.05);
}

const N = (semis: number, base = 440) => base * Math.pow(2, semis / 12);

export const sfx = {
  pop: () => tone({ f: 520, to: 900, d: 0.09, type: 'triangle', v: 0.3 }),
  tick: () => tone({ f: 880, d: 0.04, type: 'square', v: 0.08 }),
  boing: () => tone({ f: 180, to: 520, d: 0.22, type: 'sine', v: 0.35 }),
  drop: () => tone({ f: 420, to: 160, d: 0.16, type: 'sine', v: 0.3 }),
  place: () => { tone({ f: 300, d: 0.07, type: 'triangle', v: 0.3 }); noise(0.05, 0.12, 900); },
  whoosh: () => noise(0.35, 0.25, 2400, 0, 'bandpass'),
  crash: () => {
    // a soft tumble, not a bang: nothing in the game should startle
    noise(0.45, 0.26, 600);
    for (let i = 0; i < 5; i++) tone({ f: 140 + Math.random() * 120, to: 70, d: 0.14, type: 'triangle', v: 0.2, at: 0.05 + i * 0.07 });
  },
  stop: () => { tone({ f: N(0), d: 0.18, type: 'square', v: 0.16 }); tone({ f: N(-5), d: 0.3, type: 'square', v: 0.16, at: 0.16 }); },
  heart: () => { tone({ f: N(12), d: 0.5, v: 0.22 }); tone({ f: N(16), d: 0.6, v: 0.18, at: 0.1 }); tone({ f: N(19), d: 0.7, v: 0.16, at: 0.2 }); },
  chime: () => [0, 4, 7, 12].forEach((s, i) => tone({ f: N(s + 3), d: 0.45, v: 0.2, at: i * 0.09 })),
  yay: () => [0, 4, 7, 12, 16, 19].forEach((s, i) => tone({ f: N(s), d: 0.3, type: 'triangle', v: 0.22, at: i * 0.07 })),
  sad: () => [7, 3, 0].forEach((s, i) => tone({ f: N(s - 12), d: 0.4, type: 'sine', v: 0.2, at: i * 0.22 })),
  uhoh: () => { tone({ f: N(3), d: 0.2, type: 'triangle', v: 0.25 }); tone({ f: N(-2), d: 0.35, type: 'triangle', v: 0.25, at: 0.22 }); },
  grumble: () => {
    const base = 80 + Math.random() * 40;
    tone({ f: base, to: base * 0.8, d: 0.28, type: 'sawtooth', v: 0.16 });
    tone({ f: base * 1.5, to: base, d: 0.22, type: 'square', v: 0.05 });
  },
  stomp: () => { tone({ f: 110, to: 50, d: 0.14, type: 'sine', v: 0.45 }); noise(0.08, 0.15, 400); },
  sigh: () => noise(0.7, 0.12, 900, 0, 'bandpass'),
  calm: (p: number) => tone({ f: 260 + p * 260, d: 0.25, v: 0.1 }),
  munch: () => [0, 1, 2].forEach((i) => noise(0.07, 0.2, 1800, i * 0.13, 'highpass')),
  snore: () => tone({ f: 90, to: 70, d: 0.8, type: 'sawtooth', v: 0.05 }),
  // a soft two-note whistle, a little different each time so it does not grate
  toot: () => {
    const f = 620 + Math.random() * 50;
    tone({ f, d: 0.26, type: 'triangle', v: 0.2, a: 0.03 });
    tone({ f: f * 1.26, d: 0.26, type: 'sine', v: 0.14, a: 0.03 });
  },
  chuff: () => [0, 1, 2, 3].forEach((i) => noise(0.11, 0.1, 700, i * 0.19, 'bandpass')),
  cheer: () => {
    const s = Math.floor(Math.random() * 3) * 2;
    tone({ f: N(7 + s), d: 0.12, type: 'triangle', v: 0.18 });
    tone({ f: N(12 + s), d: 0.2, type: 'triangle', v: 0.18, at: 0.1 });
  },
  // a soft landing on a leaf, and a small splash; both vary a little
  plop: () => tone({ f: 300 + Math.random() * 60, to: 150, d: 0.13, type: 'sine', v: 0.3 }),
  splash: () => {
    noise(0.32, 0.2, 1500 + Math.random() * 400, 0, 'bandpass');
    tone({ f: 260, to: 110, d: 0.22, type: 'sine', v: 0.22 });
  },
  giggle: () => [12, 16, 12, 16, 19].forEach((s, i) => tone({ f: N(s), d: 0.09, type: 'triangle', v: 0.16, at: i * 0.09 })),
  // a small, soft drum: rat-a-tat
  drum: () => [0, 0.16, 0.24, 0.4].forEach((at, i) => { tone({ f: 190 - (i % 2) * 30, to: 90, d: 0.12, type: 'sine', v: 0.32, at }); noise(0.04, 0.08, 1400, at); }),
  // a handful of snow landing: a soft scrunch, a little different each time
  snow: () => noise(0.1, 0.16, 900 + Math.random() * 500, 0, 'bandpass'),
  // blowing bubbles: a few light rising blips, never the same twice
  bubbles: () => [0, 1, 2].forEach((i) => tone({ f: 520 + Math.random() * 260 + i * 90, to: 900 + Math.random() * 300 + i * 90, d: 0.09, type: 'sine', v: 0.16, at: i * 0.07 })),
  // a toy going into the box: the same soft knock at a different pitch each time
  tidy: (n = 0) => { tone({ f: N([0, 4, 7, 12, 5, 9, 2, 14][n % 8] - 5), d: 0.12, type: 'triangle', v: 0.26 }); noise(0.05, 0.1, 800); },
  // the moon buggy: a long floaty hop, and a hammer on wood
  moonhop: () => tone({ f: 210 + Math.random() * 40, to: 640, d: 0.42, type: 'sine', v: 0.26, a: 0.04 }),
  knock: () => { tone({ f: 330 + Math.random() * 60, to: 210, d: 0.07, type: 'triangle', v: 0.32 }); noise(0.04, 0.14, 1700); },
  sparkle: () => [19, 24, 28, 31].forEach((s, i) => tone({ f: N(s), d: 0.25, v: 0.1, at: i * 0.06 })),
};

/* ---------- Robot disco: an original four-on-the-floor loop ---------- */
let discoTimer: number | null = null;
let discoGain: GainNode | null = null;

export function startDisco() {
  stopDisco();
  const ac = audio();
  if (!noiseBuf) noise(0.01, 0.0001);
  const bus = ac.createGain();
  bus.gain.value = 0.0001;
  bus.gain.exponentialRampToValueAtTime(0.75, ac.currentTime + 0.4);
  bus.connect(out());
  discoGain = bus;

  const pad = ac.createGain(); // chords, ducked by the kick
  pad.gain.value = 0.5;
  const sweep = ac.createBiquadFilter();
  sweep.type = 'lowpass';
  sweep.Q.value = 6;
  pad.connect(sweep).connect(bus);

  const bpm = 118;
  const step = 60 / bpm / 4;
  const chords = [[-12, 3, 7, 10], [-16, 0, 3, 8], [-9, 3, 7, 12], [-14, 2, 5, 10]]; // Am7 F C G (relative to A)
  const bassLine = [0, 0, 12, 0, 0, 10, 12, 0, 0, 0, 12, 0, 3, 5, 7, 10];
  let next = ac.currentTime + 0.08;
  let i = 0;

  const kick = (t: number) => {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(0.9, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g).connect(bus);
    o.start(t);
    o.stop(t + 0.25);
    pad.gain.setValueAtTime(0.12, t);
    pad.gain.linearRampToValueAtTime(0.5, t + step * 3.2);
  };
  const hat = (t: number, v: number) => {
    const s = ac.createBufferSource();
    if (!noiseBuf) noise(0.01, 0.0001);
    s.buffer = noiseBuf;
    const f = ac.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 7000;
    const g = ac.createGain();
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    s.connect(f).connect(g).connect(bus);
    s.start(t);
    s.stop(t + 0.07);
  };
  const clap = (t: number) => {
    const s = ac.createBufferSource();
    s.buffer = noiseBuf;
    const f = ac.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1500;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.35, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    s.connect(f).connect(g).connect(bus);
    s.start(t);
    s.stop(t + 0.2);
  };
  const bass = (t: number, semis: number) => {
    const o = ac.createOscillator();
    const f = ac.createBiquadFilter();
    const g = ac.createGain();
    o.type = 'sawtooth';
    o.frequency.value = 55 * Math.pow(2, semis / 12);
    f.type = 'lowpass';
    f.Q.value = 9;
    f.frequency.setValueAtTime(900, t);
    f.frequency.exponentialRampToValueAtTime(140, t + step * 0.9);
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + step * 0.95);
    o.connect(f).connect(g).connect(bus);
    o.start(t);
    o.stop(t + step);
  };
  const stab = (t: number, notes: number[], len: number) => {
    for (const n of notes) {
      for (const det of [-6, 6]) {
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.type = 'sawtooth';
        o.frequency.value = 220 * Math.pow(2, n / 12);
        o.detune.value = det;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.07, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + len);
        o.connect(g).connect(pad);
        o.start(t);
        o.stop(t + len + 0.05);
      }
    }
  };

  const schedule = () => {
    while (next < ac.currentTime + 0.2) {
      const s = i % 16;
      const bar = Math.floor(i / 16) % 4;
      const root = chords[bar][0] + 12;
      if (s % 4 === 0) kick(next);
      if (s % 4 === 2) hat(next, 0.22);
      else if (s % 2 === 1) hat(next, 0.06);
      if (s === 4 || s === 12) clap(next);
      bass(next, root + bassLine[s] - 12);
      if (s === 0 || s === 6 || s === 10) stab(next, chords[bar].slice(1), step * 2.4);
      // slow filter sweep across the four bars, the classic "opening up" sound
      const phase = ((i % 64) / 64) * Math.PI * 2;
      sweep.frequency.setValueAtTime(900 + 1600 * (0.5 - 0.5 * Math.cos(phase)), next);
      next += step;
      i++;
    }
  };
  schedule();
  discoTimer = window.setInterval(schedule, 60);
}

export function stopDisco() {
  if (discoTimer != null) {
    clearInterval(discoTimer);
    discoTimer = null;
  }
  if (discoGain && actx) {
    const g = discoGain;
    g.gain.cancelScheduledValues(actx.currentTime);
    g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), actx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + 0.5);
    setTimeout(() => g.disconnect(), 800);
    discoGain = null;
  }
}
