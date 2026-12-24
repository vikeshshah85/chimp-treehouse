import { h, rand, svg } from '../core/dom';
import { glide } from '../core/input';
import type { Ctx } from '../core/scene';
import { sfx } from '../core/sfx';
import { sparkles } from './parts';

/** Weather and wildlife. All of it is slow and quiet, none of it matters to a game, and the animals answer a tap. */
export type Weather = 'sun' | 'rain' | 'breeze' | 'night';

const bits = (cls: string, n: number, make: (el: HTMLElement, i: number) => void) =>
  h('div', { class: `abs nature ${cls}` }, ...Array.from({ length: n }, (_, i) => {
    const el = h('i');
    make(el, i);
    return el;
  }));

export function weather(ctx: Ctx, kind: Weather) {
  ctx.root.dataset.weather = kind;
  ctx.onEnd(() => delete ctx.root.dataset.weather);
  if (kind !== 'night') {
    ctx.root.append(bits('clouds', 3, (el, i) => {
      const secs = 70 + i * 22;
      Object.assign(el.style, { top: `${28 + i * 46}px`, animationDuration: `${secs}s`, animationDelay: `${-secs * (0.2 + i * 0.3)}s`, scale: String(1 - i * 0.2) });
    }));
  }
  if (kind === 'rain') {
    ctx.root.append(
      svg(`<svg class="abs nature rainbow" viewBox="0 0 900 460" width="900" height="460" aria-hidden="true"><g fill="none" stroke-width="16">
        ${['#ff7b7b', '#ffb35c', '#ffe066', '#7ddc8a', '#6fc4ff', '#b79bff'].map((c, i) => `<path d="M${20 + i * 16} 460 A ${430 - i * 16} ${430 - i * 16} 0 0 1 ${880 - i * 16} 460" stroke="${c}"/>`).join('')}</g></svg>`),
      bits('rain', 34, (el) => {
        const secs = rand(1.7, 2.6);
        Object.assign(el.style, { left: `${rand(0, 1280)}px`, animationDuration: `${secs}s`, animationDelay: `${-rand(0, secs)}s` });
      }),
    );
  }
  if (kind === 'breeze') {
    ctx.root.append(bits('petals', 14, (el, i) => {
      const secs = rand(12, 20);
      Object.assign(el.style, { top: `${rand(40, 560)}px`, background: ['#ffb3cf', '#ffd98a', '#b9f0c4'][i % 3], animationDuration: `${secs}s`, animationDelay: `${-rand(0, secs)}s` });
    }));
  }
  if (kind === 'night') {
    ctx.root.append(
      bits('glows', 14, (el) => {
        const secs = rand(7, 13);
        Object.assign(el.style, { left: `${rand(20, 1240)}px`, top: `${rand(260, 620)}px`, animationDuration: `${secs}s`, animationDelay: `${-rand(0, secs)}s` });
      }),
      bits('shooting', 1, () => {}),
    );
  }
}

/** Two birds that cross the sky now and then. */
export function birds(ctx: Ctx) {
  ctx.root.append(...[0, 1].map((i) => {
    const b = svg('<svg class="abs nature bird" viewBox="0 0 80 40" width="72" height="36" aria-hidden="true"><path class="wing" d="M4 14 Q22 2 40 22 Q58 2 76 14" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/></svg>');
    Object.assign(b.style, { top: `${150 + i * 34}px`, animationDelay: `${-9 - i * 1.3}s` });
    return b;
  }));
}

/** An animal that potters about and does a trick when it is tapped. */
function potter(ctx: Ctx, cls: string, art: string, size: number, y: number, range: [number, number], trick: string) {
  const el = h('div', { class: `abs critter ${cls}`, 'data-test': cls }, svg(art));
  let x = rand(...range);
  Object.assign(el.style, { left: `${x}px`, top: `${y}px`, width: `${size}px`, height: `${size}px` });
  ctx.root.append(el);
  let busy = false;
  ctx.on(el, () => {
    if (busy) return;
    busy = true;
    sfx.giggle();
    el.classList.remove('walking');
    el.classList.add(trick);
    sparkles(ctx.root, el.offsetLeft + size / 2, el.offsetTop, 3);
    setTimeout(() => { el.classList.remove(trick); busy = false; }, 900);
  });
  (async () => {
    for (;;) {
      await ctx.wait(rand(2500, 6000), true);
      if (busy) continue;
      const to = Math.max(range[0], Math.min(range[1], x + rand(-170, 170)));
      el.classList.add('walking');
      await glide(el, to, y, Math.abs(to - x) * 16 + 200, 'linear');
      x = to;
      el.classList.remove('walking');
      ctx.check();
    }
  })().catch(() => {});
  return el;
}

export const crab = (ctx: Ctx, y = 560, range: [number, number] = [180, 420]) =>
  potter(ctx, 'crab', `<svg viewBox="0 0 120 120" width="100%" height="100%" aria-hidden="true"><g class="legs" stroke="#d9492f" stroke-width="7" stroke-linecap="round"><path d="M34 92 L20 108"/><path d="M48 96 L42 112"/><path d="M72 96 L78 112"/><path d="M86 92 L100 108"/></g>
    <g class="claws" fill="#ff7352"><path d="M30 76 L14 56" stroke="#ff7352" stroke-width="8" stroke-linecap="round"/><path d="M14 58 Q-4 40 10 28 L15 42 L26 32 Q32 52 14 58 Z"/><path d="M90 76 L106 56" stroke="#ff7352" stroke-width="8" stroke-linecap="round"/><path d="M106 58 Q124 40 110 28 L105 42 L94 32 Q88 52 106 58 Z"/></g>
    <path d="M48 66 V46 M72 66 V46" stroke="#ff7352" stroke-width="6"/><ellipse cx="60" cy="80" rx="36" ry="25" fill="#ff7352"/><circle cx="48" cy="42" r="10" fill="#fff"/><circle cx="72" cy="42" r="10" fill="#fff"/><circle cx="49" cy="43" r="5" fill="#42201a"/><circle cx="71" cy="43" r="5" fill="#42201a"/><path d="M48 84 Q60 94 72 84" fill="none" stroke="#8f2a18" stroke-width="4" stroke-linecap="round"/></svg>`, 110, y, range, 'twirl');

/** A little moon bug that hops slowly, as if it weighed nothing. */
export const moonbug = (ctx: Ctx, y = 478, range: [number, number] = [430, 780]) =>
  potter(ctx, 'moonbug', `<svg viewBox="0 0 120 120" width="100%" height="100%" aria-hidden="true"><g stroke="#4c5fb0" stroke-width="5" stroke-linecap="round" fill="none"><path d="M48 50 Q40 32 30 30"/><path d="M72 50 Q80 32 90 30"/><path d="M44 96 V108 M60 98 V110 M76 96 V108"/></g><circle cx="29" cy="29" r="7" fill="#ffe27a"/><circle cx="91" cy="29" r="7" fill="#ffe27a"/>
    <path d="M22 86 Q22 46 60 46 Q98 46 98 86 Q98 100 60 100 Q22 100 22 86 Z" fill="#7c93ec"/><g fill="#a9bbff"><circle cx="40" cy="62" r="6"/><circle cx="84" cy="66" r="7"/><circle cx="62" cy="56" r="4.500"/></g><circle cx="48" cy="78" r="9" fill="#fff"/><circle cx="72" cy="78" r="9" fill="#fff"/><circle cx="49" cy="79" r="4.500" fill="#1d2450"/><circle cx="71" cy="79" r="4.500" fill="#1d2450"/></svg>`, 100, y, range, 'float');

/** A fish that jumps out of the lagoon every few seconds. */
export function fish(ctx: Ctx, x = 560, y = 380) {
  const el = svg(`<svg class="abs nature fish" viewBox="0 0 90 60" width="66" height="44" aria-hidden="true"><path d="M8 30 Q34 2 64 30 Q34 58 8 30 Z M60 30 L84 12 V48 Z" fill="#ffa63d"/><circle cx="26" cy="27" r="5" fill="#3a2410"/></svg>`);
  Object.assign(el.style, { left: `${x}px`, top: `${y}px` });
  ctx.root.append(el);
}
