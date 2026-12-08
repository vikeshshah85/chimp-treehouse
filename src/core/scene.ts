import { h } from './dom';
import { sceneRoot } from './stage';
import { caption, FAST, hush, speak } from './voice';

/** Thrown inside a scene's script when the scene has been left. */
export class Cancel extends Error {}

/** Something that speaks. voiceTag picks which recording of a chimp line to use ('a' or 'b'). */
export interface Talker { talk(on: boolean): void; voiceTag?: string }

/** A running scene. Every helper stops quietly once the scene ends. */
export class Ctx {
  alive = true;
  private ends = new Set<() => void>();
  constructor(public root: HTMLElement) {}

  check() {
    if (!this.alive) throw new Cancel();
  }
  onEnd(fn: () => void) {
    this.ends.add(fn);
    return () => this.ends.delete(fn);
  }
  end() {
    if (!this.alive) return;
    this.alive = false;
    for (const fn of [...this.ends]) {
      try {
        fn();
      } catch {
        /* ignore */
      }
    }
    this.ends.clear();
  }

  /** Pause. Very short in fast test mode. */
  wait(ms: number, exact = false): Promise<void> {
    this.check();
    return new Promise<void>((res, rej) => {
      const off = this.onEnd(() => {
        clearTimeout(t);
        rej(new Cancel());
      });
      const t = setTimeout(() => {
        off();
        res();
      }, FAST && !exact ? Math.min(ms, 12) : ms);
    });
  }

  /** When the child last touched something they had been asked to touch. */
  private touched = 0;
  /** The child is busy doing what was asked: a prompt will not repeat over them. */
  poke() {
    this.touched = performance.now();
  }

  /** Speak a line and wait for it to finish. */
  async say(id: string, by?: Talker): Promise<void> {
    this.check();
    await speak(id, by ? (on) => by.talk(on) : undefined, by?.voiceTag);
    this.check();
  }

  /** Speak a line without waiting. */
  tell(id: string, by?: Talker) {
    if (!this.alive) return;
    void speak(id, by ? (on) => by.talk(on) : undefined, by?.voiceTag);
  }

  /** Wait for a tap on an element (fires on touch-down). */
  tap(el: Element): Promise<PointerEvent> {
    this.check();
    return new Promise((res, rej) => {
      const on = (e: Event) => {
        cleanup();
        res(e as PointerEvent);
      };
      const off = this.onEnd(() => {
        cleanup();
        rej(new Cancel());
      });
      const cleanup = () => {
        el.removeEventListener('pointerdown', on);
        off();
      };
      el.addEventListener('pointerdown', on);
    });
  }

  /** Listen for taps for the life of the scene. */
  on(el: Element, fn: (e: PointerEvent) => void) {
    const wrapped = (e: Event) => {
      if (this.alive) fn(e as PointerEvent);
    };
    el.addEventListener('pointerdown', wrapped);
    this.onEnd(() => el.removeEventListener('pointerdown', wrapped));
  }

  /**
   * Ask the child to choose: speak the question, then name each choice aloud while it
   * wiggles on its own, then wiggle them all and wait. Repeats after a quiet spell.
   * A child who cannot read hears every option before picking, and can still tap at any time.
   */
  async promptEach<T>(first: string, items: Spoken[], action: Promise<T>, by?: Talker): Promise<T> {
    this.check();
    let finished = false;
    const all = items.flatMap((i) => i.targets);
    const live = (t: Element) => t.isConnected && !t.classList.contains('settled');
    const clear = () => all.forEach((t) => t.classList.remove('nudge', 'reading'));
    const stop = () => {
      finished = true;
      clear();
    };
    action.then(stop, stop);
    const nag = async () => {
      try {
        while (!finished && this.alive) {
          clear();
          await this.say(first, by);
          for (const item of items) {
            if (finished || !this.alive) return;
            clear();
            item.targets.filter(live).forEach((t) => t.classList.add('reading'));
            await this.say(item.line, item.by);
            if (finished || !this.alive) return;
            await this.wait(220);
          }
          if (finished || !this.alive) return;
          clear();
          all.filter(live).forEach((t) => t.classList.add('nudge'));
          await this.wait(FAST ? 400 : 8000, true);
        }
      } catch {
        /* scene ended */
      }
    };
    void nag();
    try {
      return await action;
    } finally {
      hush();
      clear();
    }
  }

  /**
   * Ask the child to do something: speak the prompt, make the target wiggle,
   * and repeat the prompt if nothing happens for a while.
   */
  async prompt<T>(id: string, targets: Element[], action: Promise<T>, by?: Talker, quiet = false): Promise<T> {
    this.check();
    let finished = false;
    const stop = () => {
      finished = true;
      targets.forEach((t) => t.classList.remove('nudge'));
    };
    action.then(stop, stop);
    // Every touch on a target starts the quiet spell again, so the line is only repeated to a
    // child who has stopped, never over one who is busy doing it.
    const note = (e: Event) => {
      const at = e.target as Node;
      if (targets.some((t) => t === at || t.contains(at))) this.poke();
    };
    this.root.addEventListener('pointerdown', note, true);
    const nag = async () => {
      try {
        // quiet: the child has just heard this, so wiggle first and only speak if they are stuck
        if (!quiet) await this.say(id, by);
        while (!finished && this.alive) {
          targets.forEach((t) => t.isConnected && !t.classList.contains('settled') && t.classList.add('nudge'));
          this.poke();
          for (;;) {
            const left = this.touched + (FAST ? 400 : 8000) - performance.now();
            if (left <= 0 || finished || !this.alive) break;
            await this.wait(left, true);
          }
          if (finished || !this.alive) break;
          await this.say(id, by);
        }
      } catch {
        /* scene ended */
      }
    };
    void nag();
    try {
      return await action;
    } finally {
      this.root.removeEventListener('pointerdown', note, true);
      hush();
    }
  }
}

export interface Spoken { line: string; targets: Element[]; by?: Talker }

export type SceneFn = (ctx: Ctx, params?: any) => Promise<void> | void;
const scenes: Record<string, SceneFn> = {};
let current: Ctx | null = null;
let currentName = '';

export function register(name: string, fn: SceneFn) {
  scenes[name] = fn;
}

export const sceneName = () => currentName;

export function go(name: string, params?: unknown) {
  const fn = scenes[name];
  if (!fn) throw new Error(`No scene called ${name}`);
  current?.end();
  hush();
  caption(null);
  sceneRoot.replaceChildren();
  sceneRoot.className = `scene-${name} enter`;
  currentName = name;
  (window as any).__scene = name;
  ((window as any).__history ??= []).push(name);
  const ctx = new Ctx(sceneRoot);
  current = ctx;
  requestAnimationFrame(() => sceneRoot.classList.remove('enter'));
  Promise.resolve()
    .then(() => fn(ctx, params))
    .catch((err) => {
      if (err instanceof Cancel) return;
      console.error(`Scene ${name} failed`, err);
      (window as any).__sceneError = String(err?.stack ?? err);
      if (ctx.alive) {
        sceneRoot.append(h('div', { class: 'oops' }, 'Oops! Tap to go back.'));
        sceneRoot.addEventListener('pointerdown', () => go('start'), { once: true });
      }
    });
}
