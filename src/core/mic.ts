import type { Ctx } from './scene';
import { audio } from './sfx';
import { save } from './store';

let stream: MediaStream | null = null;
let analyser: AnalyserNode | null = null;

/** Ask for the microphone (only ever called from the grown-ups' corner). */
export async function enableMic(): Promise<boolean> {
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false } });
    const ac = audio();
    const src = ac.createMediaStreamSource(stream);
    analyser = ac.createAnalyser();
    analyser.fftSize = 1024;
    src.connect(analyser);
    return true;
  } catch {
    stream = null;
    analyser = null;
    return false;
  }
}

export const micReady = () => !!analyser;

/** Call back once when somebody shouts. Quietly does nothing if the microphone is off. */
export function onShout(ctx: Ctx, cb: () => void, threshold = 0.22) {
  if (!save.settings.mic) return () => {};
  let stopped = false;
  let hot = 0;
  let raf = 0;
  const buf = new Float32Array(1024);
  const begin = async () => {
    if (!analyser) await enableMic();
    if (!analyser || stopped) return;
    const loop = () => {
      if (stopped || !analyser) return;
      analyser.getFloatTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
      const rms = Math.sqrt(sum / buf.length);
      hot = rms > threshold ? hot + 1 : 0;
      if (hot >= 3) {
        stopped = true;
        cb();
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  };
  void begin();
  const stop = () => {
    stopped = true;
    cancelAnimationFrame(raf);
  };
  ctx.onEnd(stop);
  return stop;
}

/** Record a short voice clip. Returns a stop function that resolves to the clip. */
export async function startRecording(): Promise<(() => Promise<Blob | null>) | null> {
  try {
    const s = await navigator.mediaDevices.getUserMedia({ audio: true });
    const rec = new MediaRecorder(s);
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => chunks.push(e.data);
    rec.start();
    return () =>
      new Promise((res) => {
        rec.onstop = () => {
          s.getTracks().forEach((t) => t.stop());
          res(chunks.length ? new Blob(chunks, { type: rec.mimeType }) : null);
        };
        rec.stop();
      });
  } catch {
    return null;
  }
}
