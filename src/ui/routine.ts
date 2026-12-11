import type { Chimp, Mood } from '../chars/chimp';
import { LINES } from '../content/lines';
import { emoji, type EmojiName } from '../art/emoji';
import { h } from '../core/dom';
import { glide, type Hug, hugStart } from '../core/input';
import { onShout } from '../core/mic';
import type { Ctx } from '../core/scene';
import { sfx } from '../core/sfx';
import { type Profile, session } from '../core/store';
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
 * With two children, show which child an instruction is for: their name tag glows and wiggles
 * for as long as it is theirs. (Nothing shows when it is for both, or when one child plays alone.)
 */
export async function forOne<T>(ctx: Ctx, who: Actor | Actor[], fn: () => Promise<T>): Promise<T> {
  const humans = (Array.isArray(who) ? who : [who]).filter((a) => a.human);
  const tag = session.players.length === 2 && humans.length === 1 ? ctx.root.querySelector(`.banner[data-p="${humans[0].p.id}"]`) : null;
  tag?.classList.add('choosing');
  try {
    return await fn();
  } finally {
    tag?.classList.remove('choosing');
  }
}

/** The three things that help a chimp, in the order they are done. */
export type Step = 'stop' | 'hug' | 'choose';
export const STEPS: { id: Step; pic: EmojiName; word: string }[] = [
  { id: 'stop', pic: 'hand', word: 'Stop' },
  { id: 'hug', pic: 'heart', word: 'Hug' },
  { id: 'choose', pic: 'think', word: 'Choose' },
];
const strips = new WeakMap<Ctx, HTMLElement>();

/**
 * The step strip: the same three pictures in the top corner of every game, lighting up as each
 * step is done, so every game visibly runs the same Stop, Hug, Choose. It appears with the first
 * step and stays. 'done' lights all three with nothing pulsing.
 */
export function markStep(ctx: Ctx, step: Step | 'done') {
  let el = strips.get(ctx);
  if (!el || !el.isConnected) {
    el = h('div', { class: 'step-strip pop-in', 'data-test': 'strip' }, ...STEPS.map((s) => h('div', { class: `st st-${s.id}` }, emoji(s.pic, 42))));
    ctx.root.append(el);
    strips.set(ctx, el);
  }
  const k = step === 'done' ? STEPS.length : STEPS.findIndex((s) => s.id === step);
  el.querySelectorAll('.st').forEach((d, i) => {
    d.classList.toggle('lit', i <= k);
    d.classList.toggle('now', i === k);
  });
}

/**
 * STOP. A big hand appears for each child; they tap it (or shout, if the microphone is on).
 */
export async function stopStep(ctx: Ctx, actors: Actor[], line = 'r.stop') {
  markStep(ctx, 'stop');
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
  await forOne(ctx, actors, () => ctx.prompt(line, hands, all));
  stopListening();
  // chimps without a child (the friend in one-player games) stop too
  actors.filter((a) => !a.human).forEach((a) => a.chimp.el.classList.add('frozen'));
  await ctx.say('r.stopped');
  await ctx.wait(250);
}

/**
 * One chimp's hug: ring, heart and a red glow that fades as it calms.
 * Returns a handle, so a hug that is only an invitation can be withdrawn.
 */
export function hugOne(ctx: Ctx, a: Actor, after: Mood): Hug {
  const size = a.chimp.size * 1.25;
  const ring = hugRing(size);
  const c = centreOf(a.chimp.el);
  ring.el.style.left = `${c.x - size / 2}px`;
  ring.el.style.top = `${c.y - size / 2}px`;
  const heart = emoji('heart', 64, 'hug-heart');
  heart.style.left = `${c.x - 32}px`;
  heart.style.top = `${c.y - size / 2 - 40}px`;
  ctx.root.append(ring.el, heart);
  const startAura = parseFloat(a.chimp.el.style.getPropertyValue('--aura') || '0');
  const h = hugStart(ctx, a.chimp.el, (p) => {
    ring.set(p);
    a.chimp.setAura(startAura * (1 - p));
  });
  const done = h.done.then((hugged) => {
    ring.el.remove();
    heart.remove();
    a.chimp.el.classList.remove('nudge');
    if (hugged) {
      a.chimp.el.classList.add('settled');
      a.chimp.el.classList.remove('frozen');
      a.chimp.setMood(after);
      sfx.heart();
      const at = centreOf(a.chimp.el);
      hearts(ctx.root, at.x, at.y - 80, 4);
    }
    return hugged;
  });
  done.catch(() => {});
  return { done, cancel: h.cancel };
}

/**
 * HUG. Hold the chimp until the ring fills; the red glow fades as it calms.
 */
export async function hugStep(ctx: Ctx, actors: Actor[], line = 'r.hug', after: Mood = 'calm') {
  markStep(ctx, 'hug');
  const humans = actors.filter((a) => a.human);
  const hugs = humans.map((a) => hugOne(ctx, a, after));
  await forOne(ctx, actors, () => ctx.prompt(line, humans.map((a) => a.chimp.el), Promise.all(hugs.map((h) => h.done))));
  actors.forEach((a) => a.chimp.el.classList.remove('frozen', 'settled'));
  await ctx.wait(400);
}

export interface Choice extends CardSpec {
  /** If set, this is the chimp's unhelpful idea: play it out, then let the child choose again. */
  bad?: () => Promise<void>;
}

const talkerFor = (line: string, actor: Actor) => (LINES[line]?.[0] === 'chimp' ? actor.chimp : undefined);

/**
 * CHOOSE. Picture cards. Each choice is read aloud, with its card wiggling, before the child picks.
 * An unhelpful pick plays out gently and the child tries again. The cards come back in a
 * random order (sometimes the same one), so tapping the same spot again is not a way through.
 * After two unhelpful picks only the helpful cards are offered, so nobody is kept waiting long.
 * With two children, the game shows and says whose choice it is.
 * `again` is the line that invites another try (a scene about a tender feeling can use a gentler one).
 * Returns the id of the helpful choice that was picked.
 */
export async function chooseStep(ctx: Ctx, actor: Actor, choices: Choice[], line = 'r.choose', top = 170, again = 'r.again'): Promise<string> {
  markStep(ctx, 'choose');
  // the helpful card must not always sit in the same place
  let order = choices.some((c) => c.bad) && Math.random() < 0.5 ? [...choices].reverse() : [...choices];
  let first = true;
  let wrong = 0;
  // The screen cannot tell whose finger it is, so with two children the chooser is shown and named:
  // their chimp jumps, their name tag wiggles, and the narrator says their chimp's name.
  const shown = session.players.length === 2 && actor.human;
  const tag = shown ? ctx.root.querySelector<HTMLElement>(`.banner[data-p="${actor.p.id}"]`) : null;
  const name = `name.${actor.p.chimp.name}`;
  for (;;) {
    const { row, map } = cardRow(order, order.length > 2);
    placeRow(row, actor.ux, top);
    ctx.root.append(row);
    const cards = [...map.values()];
    const pick = Promise.race(order.map((c) => ctx.tap(map.get(c.id)!).then(() => c)));
    if (shown) {
      tag?.classList.add('choosing');
      actor.chimp.act('jump', 600);
      if (first && LINES[name]) await Promise.race([ctx.say(name), pick]);
    }
    const picked = await ctx.promptEach(
      first ? line : again,
      order.map((c) => ({ line: c.line, targets: [map.get(c.id)!], by: talkerFor(c.line, actor) })),
      pick,
    );
    tag?.classList.remove('choosing');
    sfx.pop();
    cards.forEach((c) => c.classList.add('dim', 'settled'));
    map.get(picked.id)!.classList.remove('dim');
    // only a helpful choice gets the green "yes" look; the chimp's idea is just marked as tried
    map.get(picked.id)!.classList.add(picked.bad ? 'tried' : 'chosen');
    await ctx.say(picked.line, talkerFor(picked.line, actor));
    await ctx.wait(300);
    row.remove();
    if (!picked.bad) {
      markStep(ctx, 'done');
      return picked.id;
    }
    await picked.bad();
    first = false;
    wrong++;
    order = (wrong >= 2 ? order.filter((c) => !c.bad) : order)
      .map((c) => ({ c, k: Math.random() }))
      .sort((a, b) => a.k - b.k)
      .map((x) => x.c);
  }
}

/**
 * Everyone picks one card; every card is a good answer. Each choice is read aloud first.
 * Returns each player's pick. With `confirm`, each pick is said back once everyone has chosen.
 */
export async function pickStep(ctx: Ctx, actors: Actor[], specs: CardSpec[], line: string, top = 170, confirm = true): Promise<string[]> {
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
      map.forEach((c) => {
        c.classList.add('dim', 'settled');
        c.classList.remove('nudge', 'reading');
      });
      map.get(spec.id)!.classList.remove('dim');
      map.get(spec.id)!.classList.add('chosen');
      picks[i] = spec.id;
    }),
  );
  await ctx.promptEach(
    line,
    specs.map((s) => ({ line: s.line, targets: rows.map((r) => r.map.get(s.id)!) })),
    all,
  );
  if (confirm) {
    // say each pick back, so every child hears what was chosen (only one voice at a time)
    for (const id of [...new Set(picks)]) {
      await ctx.say(specs.find((s) => s.id === id)!.line);
      await ctx.wait(200);
    }
  } else await ctx.wait(400);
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

/**
 * Cheering: the job of whoever is waiting. While a child's chimp is on the list, every tap on it
 * makes it jump and call out, so the child who is not choosing or driving is never left idle.
 * When the cheering is for somebody, each cheer also sends a small heart across to them, so the
 * child can see that it reaches their friend. A chimp with no child behind it can be made to
 * cheer by itself.
 */
export function cheerers(ctx: Ctx, actors: Actor[], words: string[]) {
  const live = new Map<Actor, Actor | undefined>();
  const counts = new Map<Actor, number>();
  const cheer = (a: Actor) => {
    const n = counts.get(a) ?? 0;
    counts.set(a, n + 1);
    a.chimp.act('jump', 600);
    sfx.cheer();
    const c = centreOf(a.chimp.el);
    const e = puff(ctx.root, c.x, a.chimp.el.offsetTop - 60, words[n % words.length], '#2a62d9');
    // the words stay on the screen, whichever side the chimp is on
    e.style.left = `${Math.max(8, Math.min(1272 - e.offsetWidth, c.x - e.offsetWidth / 2))}px`;
    const to = live.get(a);
    if (to) {
      const heart = emoji('heart', 48, 'abs cheer-heart');
      Object.assign(heart.style, { left: `${c.x - 24}px`, top: `${a.chimp.el.offsetTop + 20}px` });
      ctx.root.append(heart);
      const at = centreOf(to.chimp.el);
      void glide(heart, at.x - 24, to.chimp.el.offsetTop + 10, 850, 'ease-in-out').then(() => {
        heart.classList.add('fade-out');
        setTimeout(() => heart.remove(), 420);
      });
    }
  };
  actors.filter((a) => a.human).forEach((a) => ctx.on(a.chimp.el, () => live.has(a) && cheer(a)));
  return {
    cheer,
    has: (a: Actor) => live.has(a),
    /** `forWhom`: the chimp being cheered on, if the cheers are for one chimp. */
    start(list: Actor[], forWhom?: Actor) {
      list.forEach((a) => live.set(a, forWhom));
    },
    stop() {
      live.clear();
    },
  };
}
