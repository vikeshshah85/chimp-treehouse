import { emoji } from '../art/emoji';
import type { Chimp } from '../chars/chimp';
import { openMirror } from '../core/camera';
import { h } from '../core/dom';
import { glide } from '../core/input';
import type { Ctx } from '../core/scene';
import { sfx } from '../core/sfx';
import { save } from '../core/store';
import { FAST } from '../core/voice';
import { centreOf, hearts, sparkles } from './parts';
import { markStep, STEPS } from './routine';

/**
 * Doing Stop, Hug, Choose for real, with the body: hand up, a hug, a tap on the head.
 * For each step the chimp shows it first, then the children do it. With the mirror switched on
 * by a grown-up they see themselves in the frame (nothing is recorded, kept or sent); without it
 * the frame shows the step's picture and the chimps do it alongside them.
 * Nothing checks what the children did, so nobody can get it wrong: each step moves on by itself
 * after a few seconds, or straight away with a tap on the frame.
 */
export async function practice(ctx: Ctx, chimps: Chimp[]) {
  // the chimps stand either side of the frame
  const spots = chimps.length === 1 ? [1020] : [200, 1080];
  const sizes = chimps.map((c) => c.size);
  chimps.forEach((c) => c.resize(270));
  await Promise.all(chimps.map((c, i) => glide(c.el, spots[i] - c.size / 2, 760 - c.size * 1.22, 500)));
  chimps.forEach((c) => {
    c.setMood('happy');
    c.el.classList.remove('frozen', 'settled', 'nudge');
  });

  const mirror = save.settings.mirror ? await openMirror() : null;
  ctx.check();
  const frame = h('div', { class: 'practice-frame pop-in tappable', 'data-test': 'mirror' });
  if (mirror) {
    frame.append(mirror.el);
    ctx.onEnd(mirror.close);
  }
  ctx.root.append(frame);
  sfx.chime();
  await ctx.say('pr.intro');
  if (mirror) await ctx.say('pr.mirror');

  for (const step of STEPS) {
    markStep(ctx, step.id);
    if (!mirror) frame.replaceChildren(emoji(step.pic, 220, 'big'));
    // the chimp shows it first, with the step's picture above its head
    const badges = chimps.map((c) => {
      const b = emoji(step.pic, 76, 'practice-badge pop-in');
      const at = centreOf(c.el);
      Object.assign(b.style, { left: `${at.x - 38}px`, top: `${c.el.offsetTop - 70}px` });
      ctx.root.append(b);
      return b;
    });
    chimps.forEach((c) => c.pose(step.id));
    if (step.id === 'hug') chimps.forEach((c) => hearts(ctx.root, centreOf(c.el).x, centreOf(c.el).y - 60, 3));
    sfx.pop();
    await ctx.say(`pr.c.${step.id}`, chimps[0]);
    chimps.forEach((c) => c.pose(null));
    await ctx.wait(350);
    // now the children, with the chimps doing it again alongside them
    frame.classList.add('now');
    chimps.forEach((c) => c.pose(step.id));
    const tapped = ctx.tap(frame);
    await Promise.race([
      (async () => {
        await ctx.say(`pr.${step.id}`);
        await ctx.wait(FAST ? 50 : 3500, true);
      })(),
      tapped,
    ]);
    frame.classList.remove('now');
    chimps.forEach((c) => c.pose(null));
    badges.forEach((b) => b.remove());
    sfx.sparkle();
    sparkles(ctx.root, 640, 300, 4);
    await ctx.wait(300);
  }

  markStep(ctx, 'done');
  chimps.forEach((c) => c.setMood('joy'));
  sfx.yay();
  await ctx.say('pr.done');
  mirror?.close();
  frame.classList.add('fade-out');
  await ctx.wait(400);
  frame.remove();
  // back to their own size for whatever comes next (making the chimp, after the story)
  chimps.forEach((c, i) => {
    const at = centreOf(c.el);
    c.resize(sizes[i]);
    c.el.style.left = `${at.x - sizes[i] / 2}px`;
    c.el.style.top = `${760 - sizes[i] * 1.22}px`;
  });
}
