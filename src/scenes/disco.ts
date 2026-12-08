import { backdrop } from '../art/emoji';
import { h } from '../core/dom';
import { go, type Ctx } from '../core/scene';
import { sfx, startDisco, stopDisco } from '../core/sfx';
import { save, session } from '../core/store';
import { FAST } from '../core/voice';
import { centreOf, makeChimp, sparkles } from '../ui/parts';

/** The celebration after every habit: a short robot disco. Tap your chimp to make it dance. */
export async function discoScene(ctx: Ctx, params?: { next?: string }) {
  ctx.root.append(backdrop('disco'), h('div', { class: 'disco-light' }));
  const both = save.profiles;
  const xs = [380, 900];
  const chimps = both.map((p, i) => {
    const c = makeChimp(ctx, p, xs[i], 740, 250, i === 1);
    c.setLook({ ...p.chimp, costume: 'dj' });
    c.setMood('joy');
    c.el.classList.add('dancing');
    if (i === 1) c.el.querySelector<SVGElement>('.rig')!.style.animationDelay = '-0.25s';
    return c;
  });
  const moves = ['jump', 'spin', 'shake'];
  let over = false;
  chimps.forEach((c, i) => {
    let k = i;
    ctx.on(c.el, () => {
      if (over) return;
      c.act(moves[k++ % moves.length], 700);
      sfx.sparkle();
      const p = centreOf(c.el);
      sparkles(ctx.root, p.x, p.y - 60, 6);
    });
  });
  if (save.settings.music && !FAST) startDisco();
  ctx.onEnd(stopDisco);
  void ctx.say('d.go').catch(() => {});
  await ctx.wait(15000);
  // the end is said aloud, so the treehouse never appears under a finger that is still dancing
  over = true;
  stopDisco();
  chimps.forEach((c) => c.el.classList.remove('dancing'));
  await ctx.wait(500);
  await ctx.say('d.end');
  go(params?.next ?? (session.active ? 'hub' : 'start'));
}
