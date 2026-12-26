import { LINES, type Voice } from '../content/lines';
import { h } from './dom';
import { duck } from './music';
import { overlayRoot } from './stage';

export const FAST = new URLSearchParams(location.search).has('fast');

/** Ids that have a recorded voice file in public/audio/vo. Anything else uses the tablet's own voice. */
const recorded = new Set<string>();
export async function loadVoiceIndex() {
  try {
    const r = await fetch('audio/vo/index.json', { cache: 'no-cache' });
    if (r.ok) for (const id of (await r.json()) as string[]) recorded.add(id);
  } catch {
    /* no recorded voices yet */
  }
}

const TTS: Record<Voice, { pitch: number; rate: number }> = {
  nar: { pitch: 1.05, rate: 0.9 },
  chimp: { pitch: 1.7, rate: 1.0 },
  friend: { pitch: 1.4, rate: 0.95 },
  keeper: { pitch: 0.7, rate: 0.85 },
  v1: { pitch: 0.85, rate: 0.8 },
  v2: { pitch: 1.5, rate: 1.0 },
  v3: { pitch: 1.2, rate: 0.9 },
  zig: { pitch: 1.5, rate: 1.0 },
  dot: { pitch: 1.9, rate: 0.95 },
};

let gbVoice: SpeechSynthesisVoice | null = null;
function pickVoice() {
  const vs = window.speechSynthesis?.getVoices?.() ?? [];
  const lang = (v: SpeechSynthesisVoice) => (v.lang || '').replace('_', '-');
  gbVoice = vs.find((v) => lang(v) === 'en-GB' && v.localService) ?? vs.find((v) => lang(v) === 'en-GB') ?? vs.find((v) => lang(v).startsWith('en')) ?? null;
}
if ('speechSynthesis' in window) {
  pickVoice();
  window.speechSynthesis.onvoiceschanged = pickVoice;
}

let current: { stop: () => void } | null = null;
export function hush() {
  current?.stop();
  current = null;
}

/* ---------- captions ---------- */
const captionEl = h('div', { id: 'caption', class: 'hidden' });
overlayRoot.append(captionEl);

/** While something on screen already shows the words (the mission card), the caption stays hidden. */
let captionsOff = false;
export function hideCaptions(on: boolean) {
  captionsOff = on;
  if (on) caption(null);
}

export function caption(text: string | null, voice: Voice = 'nar') {
  if (!text || captionsOff) {
    captionEl.classList.add('hidden');
    return;
  }
  captionEl.className = `v-${voice}`;
  captionEl.replaceChildren();
  // *word* becomes a big key word. Text is split, never injected as HTML.
  text.split(/(\*[^*]+\*)/).forEach((part) => {
    if (!part) return;
    if (part.startsWith('*')) captionEl.append(h('b', null, part.slice(1, -1)));
    else captionEl.append(part);
  });
}

export const lineText = (id: string) => (LINES[id]?.[1] ?? id).replace(/\*/g, '');

/**
 * Speak a line. Resolves when it has finished (or straight away in fast test mode).
 * The promise never rejects: callers decide whether the scene is still alive.
 */
export function speak(id: string, onTalk?: (on: boolean) => void, tag?: string): Promise<void> {
  hush();
  const entry = LINES[id];
  const voice: Voice = entry?.[0] ?? 'nar';
  const raw = entry?.[1] ?? id;
  caption(raw, voice);
  const plain = raw.replace(/\*/g, '');
  if (FAST) return new Promise((res) => setTimeout(res, 15));

  return new Promise<void>((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      duck(false);
      onTalk?.(false);
      clearTimeout(guard);
      if (current === handle) current = null;
      resolve();
    };
    const est = 700 + plain.length * 75;
    const guard = window.setTimeout(finish, est * 1.8);
    const handle = { stop: finish as () => void };
    current = handle;
    duck(true);
    onTalk?.(true);

    // a chimp's lines are recorded once per chimp ("id.a", "id.b"), so each keeps its own voice
    const file = tag && recorded.has(`${id}.${tag}`) ? `${id}.${tag}` : recorded.has(id) ? id : recorded.has(`${id}.a`) ? `${id}.a` : null;
    if (file) {
      const a = new Audio(`audio/vo/${file}.mp3`);
      a.onended = finish;
      a.onerror = finish;
      handle.stop = () => {
        a.pause();
        finish();
      };
      a.play().catch(finish);
      return;
    }

    const synth = window.speechSynthesis;
    if (!synth) {
      // No voice on this device: hold the caption long enough to read.
      clearTimeout(guard);
      const t = window.setTimeout(finish, est);
      handle.stop = () => {
        clearTimeout(t);
        finish();
      };
      return;
    }
    if (!gbVoice) pickVoice();
    const u = new SpeechSynthesisUtterance(plain);
    if (gbVoice) u.voice = gbVoice;
    u.lang = 'en-GB';
    if (!gbVoice) {
      // The voice list is empty (it can arrive late on Android): try anyway, but never wait long.
      clearTimeout(guard);
      window.setTimeout(finish, est);
    }
    u.pitch = (voice === 'chimp' || voice === 'friend') && tag ? (tag === 'b' ? 1.35 : 1.75) : TTS[voice].pitch;
    u.rate = TTS[voice].rate;
    u.onend = finish;
    u.onerror = id.startsWith('ls.') ? () => { if (!done) startTimer = window.setTimeout(finish, est); } : finish;
    let startTimer = 0;
    handle.stop = () => {
      clearTimeout(startTimer);
      synth.cancel();
      finish();
    };
    // Android can drop a line that is spoken straight after a cancel, so leave a short gap.
    if (synth.speaking || synth.pending) {
      synth.cancel();
      startTimer = window.setTimeout(() => synth.speak(u), 90);
    } else synth.speak(u);
  });
}

/** Say a free-text line (names typed by a grown-up) with the tablet's own voice. */
export function speakText(text: string): Promise<void> {
  hush();
  if (FAST) return Promise.resolve();
  return new Promise((resolve) => {
    const synth = window.speechSynthesis;
    const t = window.setTimeout(resolve, 600 + text.length * 80);
    if (!synth || !gbVoice) return;
    const u = new SpeechSynthesisUtterance(text);
    u.voice = gbVoice;
    u.lang = 'en-GB';
    u.rate = 0.9;
    u.onend = () => {
      clearTimeout(t);
      resolve();
    };
    synth.cancel();
    synth.speak(u);
  });
}

/** Play a recorded clip (a grown-up's voice message). */
export function playBlob(blob: Blob): Promise<void> {
  hush();
  if (FAST) return Promise.resolve();
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const a = new Audio(url);
    const end = () => {
      URL.revokeObjectURL(url);
      resolve();
    };
    a.onended = end;
    a.onerror = end;
    current = { stop: () => { a.pause(); end(); } };
    a.play().catch(end);
  });
}
