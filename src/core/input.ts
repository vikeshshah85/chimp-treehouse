import { clamp } from './dom';
import { Cancel, type Ctx } from './scene';
import { sfx } from './sfx';
import { toStage } from './stage';
import { FAST } from './voice';

/** A hug in progress. `done` is true if the child finished it, false if it was withdrawn. */
export interface Hug { done: Promise<boolean>; cancel: () => void }

/**
 * A hug: press and hold until the ring fills. Built for small hands:
 * progress is kept if they let go, and every new touch adds a little,
 * so a child who taps instead of holding still gets there.
 */
export function hugStart(ctx: Ctx, el: Element, onProgress: (p: number) => void, need = 1700): Hug {
  ctx.check();
  let cancel = () => {};
  const done = new Promise<boolean>((res, rej) => {
    let p = 0;
    const fingers = new Set<number>();
    let last = performance.now();
    let raf = 0;
    let lastBeep = 0;
    const finish = () => {
      onProgress(1);
      cleanup();
      res(true);
    };
    const down = (e: Event) => {
      e.preventDefault();
      fingers.add((e as PointerEvent).pointerId);
      p = Math.min(1, p + (FAST ? 1 : 0.14));
      if (p >= 1) finish(); // a child who taps instead of holding still gets there
    };
    const up = (e: Event) => {
      fingers.delete((e as PointerEvent).pointerId);
    };
    const loop = (now: number) => {
      const dt = now - last;
      last = now;
      if (fingers.size > 0) p += dt / need;
      else p -= dt / 60000; // it fades very slowly, so a child who taps once a second still gets there
      p = clamp(p, 0, 1);
      onProgress(p);
      if (fingers.size > 0 && now - lastBeep > 260) {
        lastBeep = now;
        sfx.calm(p);
      }
      if (p >= 1) return finish();
      raf = requestAnimationFrame(loop);
    };
    const off = ctx.onEnd(() => {
      cleanup();
      rej(new Cancel());
    });
    const cleanup = () => {
      cancelAnimationFrame(raf);
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      off();
    };
    cancel = () => {
      cleanup();
      res(false);
    };
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    raf = requestAnimationFrame(loop);
  });
  return { done, cancel: () => cancel() };
}

export interface DragOpts {
  onStart?: () => void;
  onMove?: (x: number, y: number) => void;
  /** Called on release with the stage position and whether the finger actually moved. */
  onEnd: (x: number, y: number, moved: boolean) => void;
}

/** Make an absolutely-positioned element follow a finger. Coordinates are stage pixels (element centre). */
export function draggable(ctx: Ctx, el: HTMLElement, opts: DragOpts) {
  let id: number | null = null;
  let dx = 0;
  let dy = 0;
  let moved = false;
  let sx = 0;
  let sy = 0;
  const down = (e: PointerEvent) => {
    if (id !== null) return;
    id = e.pointerId;
    const p = toStage(e);
    const cx = el.offsetLeft + el.offsetWidth / 2;
    const cy = el.offsetTop + el.offsetHeight / 2;
    dx = cx - p.x;
    dy = cy - p.y;
    sx = p.x;
    sy = p.y;
    moved = false;
    el.setPointerCapture?.(e.pointerId);
    el.classList.add('dragging');
    opts.onStart?.();
    e.preventDefault();
  };
  const move = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    const p = toStage(e);
    if (Math.hypot(p.x - sx, p.y - sy) > 18) moved = true;
    const x = p.x + dx;
    const y = p.y + dy;
    el.style.left = `${x - el.offsetWidth / 2}px`;
    el.style.top = `${y - el.offsetHeight / 2}px`;
    opts.onMove?.(x, y);
  };
  const up = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    id = null;
    el.classList.remove('dragging');
    const x = el.offsetLeft + el.offsetWidth / 2;
    const y = el.offsetTop + el.offsetHeight / 2;
    opts.onEnd(x, y, moved);
  };
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  const off = () => {
    el.removeEventListener('pointerdown', down);
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerup', up);
    el.removeEventListener('pointercancel', up);
  };
  ctx.onEnd(off);
  return off;
}

/** Glide an absolutely-positioned element to a new top-left position. */
export function glide(el: HTMLElement, left: number, top: number, ms = 500, ease = 'cubic-bezier(.3,1.3,.5,1)') {
  return new Promise<void>((res) => {
    const d = FAST ? 10 : ms;
    el.style.transition = `left ${d}ms ${ease}, top ${d}ms ${ease}, transform ${d}ms ${ease}`;
    // Force layout so the transition starts from the current place.
    void el.offsetWidth;
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
    setTimeout(() => {
      el.style.transition = '';
      res();
    }, d + 20);
  });
}
