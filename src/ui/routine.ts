import type { Chimp } from '../chars/chimp';
import { emoji } from '../art/emoji';
import { hug } from '../core/input';
import { onShout } from '../core/mic';
import type { Ctx } from '../core/scene';
import { sfx } from '../core/sfx';
import type { Profile } from '../core/store';
import { FAST } from '../core/voice';
import { cardRow, type CardSpec, centreOf, hearts, hugRing, placeRow, puff, stopHand } from './parts';

/** One chimp and the child (if any) who looks after it in this scene. */
export interface Actor {
  p: Profile;
  chimp: Chimp;
  /** centre of this player's part of the screen, for their buttons and cards */
  ux: number;
  human: boolean;
}

/**
 * STOP. A big hand appears for each child; they tap it (or shout, if the microphone is on).
 */
export async function stopStep(ctx: Ctx, actors: Actor[], line = 'r.stop') {
  const humans = actors.filter((a) => a.human);
  const hands = humans.map((a) => {
    const hand = stopHand();
    const c = centreOf(a.chimp.el);
    hand.style.left = `${a.ux - 115}px`;
    hand.style.top = `${Math.max(150, c.y - 400)}px`;
    hand.dataset.test = `stop-${a.p.id}`;
    ctx.root.append(hand);
    return hand;
  });
  const hit = (i: number) => {
    const hand = hands[i];
    if (hand.classList.contains('hit')) return;
    hand.classList.add('hit', 'settled');
    hand.classList.remove('nudge');
    const a = humans[i];
    a.chimp.el.classList.add('frozen');
    a.chimp.setMood('oops');
    sfx.stop();
    setTimeout(() => hand.remove(), 500);
  };
  const all = Promise.all(
    humans.map(async (_, i) => {
      await ctx.tap(hands[i]);
      hit(i);
    }),
  );
  const stopListening = onShout(ctx, () => hands.forEach((hd) => hd.dispatchEvent(new PointerEvent('pointerdown'))));
  await ctx.prompt(line, hands, all);
  stopListening();
  // chimps without a child (the friend in one-player games) stop too
  actors.filter((a) => !a.human).forEach((a) => a.chimp.el.classList.add('frozen'));
  await ctx.say('r.stopped');
  await ctx.wait(250);
}

/**
 * HUG. Hold the chimp until the ring fills; the red glow fades as it calms.
 */
export async function hugStep(ctx: Ctx, actors: Actor[], line = 'r.hug', after: 'calm' | 'happy' = 'calm') {
  const humans = actors.filter((a) => a.human);
  const rings = humans.map((a) => {
    const size = a.chimp.size * 1.25;
    const ring = hugRing(size);
    const c = centreOf(a.chimp.el);
    ring.el.style.left = `${c.x - size / 2}px`;
    ring.el.style.top = `${c.y - size / 2}px`;
    ctx.root.append(ring.el);
    const heart = emoji('heart', 64, 'hug-heart');
    heart.style.left = `${c.x - 32}px`;
    heart.style.top = `${c.y - size / 2 - 40}px`;
    ctx.root.append(heart);
    return { ring, heart };
  });
  const startAura = humans.map((a) => parseFloat(a.chimp.el.style.getPropertyValue('--aura') || '0'));
  const all = Promise.all(
    humans.map(async (a, i) => {
      await hug(ctx, a.chimp.el, (p) => {
        rings[i].ring.set(p);
        a.chimp.setAura(startAura[i] * (1 - p));
      });
      rings[i].ring.el.remove();
      rings[i].heart.remove();
      a.chimp.el.classList.add('settled');
      a.chimp.el.classList.remove('nudge');
      a.chimp.el.classList.remove('frozen');
      a.chimp.setMood(after);
      sfx.heart();
      const c = centreOf(a.chimp.el);
      hearts(ctx.root, c.x, c.y - 80, 4);
    }),
  );
  await ctx.prompt(line, humans.map((a) => a.chimp.el), all);
  actors.forEach((a) => a.chimp.el.classList.remove('frozen', 'settled'));
  await ctx.wait(400);
}

export interface Choice extends CardSpec {
  /** If set, this is the chimp's unhelpful idea: play it out, then let the child choose again. */
  bad?: () => Promise<void>;
}

/**
 * CHOOSE. Picture cards; an unhelpful pick plays out gently and the child tries again.
 * Returns the id of the helpful choice that was picked.
 */
export async function chooseStep(ctx: Ctx, actor: Actor, choices: Choice[], line = 'r.choose', top = 170): Promise<string> {
  let first = true;
  for (;;) {
    const order = first ? choices : [...choices].reverse();
    const { row, map } = cardRow(order, choices.length > 2);
    placeRow(row, actor.ux, top);
    ctx.root.append(row);
    const cards = [...map.values()];
    const picked = await ctx.prompt(
      first ? line : 'r.again',
      cards,
      Promise.race(order.map((c) => ctx.tap(map.get(c.id)!).then(() => c))),
    );
    sfx.pop();
    cards.forEach((c) => c.classList.add('dim'));
    map.get(picked.id)!.classList.remove('dim');
    map.get(picked.id)!.classList.add('chosen');
    await ctx.say(picked.line);
    await ctx.wait(300);
    row.remove();
    if (!picked.bad) return picked.id;
    await picked.bad();
    first = false;
  }
}

/** Everyone picks one card; every card is a good answer. Returns each player's pick. */
export async function pickStep(ctx: Ctx, actors: Actor[], specs: CardSpec[], line: string, top = 170): Promise<string[]> {
  const humans = actors.filter((a) => a.human);
  const rows = humans.map((a) => {
    const r = cardRow(specs, true);
    placeRow(r.row, a.ux, top, humans.length > 1 ? 600 : 620);
    r.row.style.gap = '18px';
    ctx.root.append(r.row);
    return r;
  });
  const picks: string[] = [];
  const all = Promise.all(
    humans.map(async (_, i) => {
      const { map } = rows[i];
      const spec = await Promise.race(specs.map((s) => ctx.tap(map.get(s.id)!).then(() => s)));
      sfx.pop();
      map.forEach((c) => { c.classList.add('dim', 'settled'); c.classList.remove('nudge'); });
      map.get(spec.id)!.classList.remove('dim');
      map.get(spec.id)!.classList.add('chosen');
      picks[i] = spec.id;
      ctx.tell(spec.line);
    }),
  );
  await ctx.prompt(line, rows.flatMap((r) => [...r.map.values()]), all);
  await ctx.wait(FAST ? 10 : 1300);
  rows.forEach((r) => r.row.remove());
  return picks;
}

/**
 * A little grumble: the chimp is allowed to stomp for a moment before "Stop".
 * Ends once every child has had a good stomp, or after a few seconds.
 */
export async function grumbleStep(ctx: Ctx, actors: Actor[], line: string) {
  const humans = actors.filter((a) => a.human);
  const counts = humans.map(() => 0);
  let done = false;
  humans.forEach((a, i) => {
    a.chimp.setMood('angry');
    ctx.on(a.chimp.el, () => {
      if (done) return;
      counts[i]++;
      a.chimp.act('stomp', 350);
      sfx.stomp();
      sfx.grumble();
      const c = centreOf(a.chimp.el);
      puff(ctx.root, c.x, c.y - 170, ['Grr!', 'Hmph!', 'Not fair!'][counts[i] % 3]);
    });
  });
  const enough = new Promise<void>((res) => {
    const started = performance.now();
    const check = () => {
      if (!ctx.alive) return res();
      const elapsed = performance.now() - started;
      const all = counts.every((c) => c >= 5);
      if ((all && (FAST || elapsed > 2500)) || elapsed > (FAST ? 4000 : 9000)) return res();
      setTimeout(check, 120);
    };
    check();
  });
  await ctx.prompt(line, humans.map((a) => a.chimp.el), enough);
  done = true;
  ctx.check();
}
