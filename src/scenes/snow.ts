import { backdrop, emoji } from '../art/emoji';
import { h, rand, svg } from '../core/dom';
import { glide } from '../core/input';
import { go, type Ctx } from '../core/scene';
import { sfx } from '../core/sfx';
import { toStage } from '../core/stage';
import { notePlay, other, session } from '../core/store';
import { banners, centreOf, hearts, homeButton, makeChimp, missionCard, moveTo, nearestTo, owl, sayCue, sparkles } from '../ui/parts';
import { type Actor, cheerers, chooseStep, forOne, hugStep, stopStep } from '../ui/routine';

const SIZE = 200;
const GROUND = 742;
const HOME = 250; // where the left chimp stands (the right one mirrors it)
const GIFT = 430; // its present, on the side nearest Nana Owl
const HOORAY = ['Hooray!', 'Ooh!', 'Open it!'];
const CARES = ["I'm here.", 'I care.', "I'm your friend."];

/** A wrapped present. Plain party colours: no holiday is named or shown. */
export const parcel = (paper: string, ribbon: string, size = 130) =>
  svg(`<svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true">
    <rect x="14" y="42" width="72" height="50" rx="7" fill="${paper}"/>
    <g fill="#fff" opacity=".45"><circle cx="28" cy="58" r="4"/><circle cx="72" cy="58" r="4"/><circle cx="34" cy="78" r="4"/><circle cx="68" cy="80" r="4"/></g>
    <rect x="43" y="42" width="14" height="50" fill="${ribbon}"/>
    <rect x="8" y="30" width="84" height="18" rx="6" fill="${paper}"/><rect x="8" y="42" width="84" height="6" rx="3" fill="rgba(0,0,0,.12)"/>
    <rect x="43" y="30" width="14" height="18" fill="${ribbon}"/>
    <g fill="${ribbon}" stroke="rgba(0,0,0,.14)" stroke-width="2"><path d="M50 30 Q22 28 24 13 Q36 3 50 30 Z"/><path d="M50 30 Q78 28 76 13 Q64 3 50 30 Z"/><circle cx="50" cy="28" r="7"/></g>
  </svg>`);

/** One mitten, thumb to the right, in a 60 x 76 box. */
const MITTEN = `<path d="M10 54 V26 Q10 4 28 4 Q44 4 45 24 L46 30 Q56 22 59 31 Q60 39 46 50 V54 Z" fill="#ffc83d" stroke="#d99a10" stroke-width="3" stroke-linejoin="round"/>
  <rect x="6" y="52" width="44" height="18" rx="8" fill="#ff7a6b" stroke="#d9574a" stroke-width="3"/>`;
const mittens = (size = 116) =>
  svg(`<svg viewBox="0 0 140 90" width="${size}" height="${(size * 90) / 140}" aria-hidden="true"><g transform="translate(6 8) rotate(-8 30 38)">${MITTEN}</g><g transform="translate(134 8) scale(-1 1) rotate(-8 30 38)">${MITTEN}</g></svg>`);

/** The choice pictures: the mittens on the ground, or the mittens with a heart. */
const throwPic = () => {
  const m = mittens(118);
  m.style.transform = 'rotate(168deg)';
  return h('div', { class: 'mit-pic' }, svg(`<svg viewBox="0 0 60 44" width="60" height="44" aria-hidden="true"><path d="M30 2 V34 M14 22 L30 38 L46 22" fill="none" stroke="#8d95a6" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></svg>`), m);
};
const thanksPic = () => h('div', { class: 'mit-pic' }, emoji('heart', 52), mittens(118));

/** Mittens on the chimp's own hands, so they move with its arms. */
function wearMittens(chimpEl: HTMLElement) {
  for (const [arm, x] of [['l', 37], ['r', 163]] as const) {
    const m = svg(`<svg><g class="mitten"><circle cx="${x}" cy="203" r="15" fill="#ffc83d" stroke="#d99a10" stroke-width="2.500"/><circle cx="${x + (arm === 'l' ? 13 : -13)}" cy="197" r="6.500" fill="#ffc83d" stroke="#d99a10" stroke-width="2.500"/>
      <rect x="${x - 13}" y="183" width="26" height="11" rx="5" fill="#ff7a6b" stroke="#d9574a" stroke-width="2" transform="rotate(${arm === 'l' ? 26 : -26} ${x} 188)"/></g></svg>`).firstElementChild!;
    chimpEl.querySelector(`.arm.${arm}`)!.append(m);
  }
}

const HAT = `<path d="M22 66 Q20 18 60 18 Q100 18 98 66 Z" fill="#8e6cef"/><g stroke="#b79cff" stroke-width="7" stroke-linecap="round"><path d="M45 24 L39 60"/><path d="M75 24 L81 60"/></g><rect x="14" y="58" width="92" height="22" rx="11" fill="#ffd45e"/><circle cx="60" cy="14" r="13" fill="#ffd45e"/>`;
const SCARF = `<path d="M74 28 L84 82 L106 76 L94 22 Z" fill="#ff8a4c"/><path d="M8 18 Q60 48 112 18 L114 38 Q60 70 6 38 Z" fill="#ff8a4c"/><g stroke="#ffe0c2" stroke-width="5" stroke-linecap="round"><path d="M82 52 l17 -4"/><path d="M85 66 l17 -4"/><path d="M34 34 l-2 16"/></g>`;
const EYE = `<circle cx="60" cy="50" r="24" fill="#3a3a52"/><circle cx="68" cy="42" r="7" fill="#fff"/>`;
type Bit = 'eyeL' | 'eyeR' | 'hat' | 'scarf';
const BITS: Record<Bit, { art: string; size: number; x: number; y: number }> = {
  // where each thing waits on the snow: two on each side, so two children have two each
  hat: { art: HAT, size: 112, x: 300, y: 672 },
  eyeL: { art: EYE, size: 96, x: 452, y: 672 },
  eyeR: { art: EYE, size: 96, x: 828, y: 672 },
  scarf: { art: SCARF, size: 112, x: 980, y: 672 },
};

/** The snow chimp: two big snowballs with round ears. Bluish edges keep white snow clear of white snow. */
function snowChimp() {
  const el = svg(`<svg class="abs snow-chimp" viewBox="0 0 300 380" width="300" height="380" aria-hidden="true">
    <defs><radialGradient id="ball" cx=".38" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".62" stop-color="#eef5ff"/><stop offset="1" stop-color="#b9d0f2"/></radialGradient></defs>
    <ellipse cx="150" cy="362" rx="112" ry="13" fill="#9db9e2" opacity=".5"/>
    <g class="grow body"><circle cx="150" cy="264" r="98" fill="url(#ball)" stroke="#8fb0de" stroke-width="4"/><ellipse cx="150" cy="280" rx="54" ry="56" fill="#fff" opacity=".8"/></g>
    <g class="grow head"><g fill="url(#ball)" stroke="#8fb0de" stroke-width="4"><circle cx="70" cy="112" r="29"/><circle cx="230" cy="112" r="29"/><circle cx="150" cy="112" r="76"/></g>
      <g fill="#dbe8fb"><circle cx="70" cy="112" r="15"/><circle cx="230" cy="112" r="15"/></g>
      <ellipse cx="150" cy="140" rx="48" ry="32" fill="#fff" stroke="#c7daf5" stroke-width="3"/><ellipse cx="150" cy="126" rx="7" ry="4.500" fill="#8fb0de"/><path d="M126 143 Q150 164 174 143" fill="none" stroke="#5f7fb4" stroke-width="6" stroke-linecap="round"/></g>
    <g class="bit" data-bit="eyeL" transform="translate(91 62) scale(.56)">${EYE}</g>
    <g class="bit" data-bit="eyeR" transform="translate(142 62) scale(.56)">${EYE}</g>
    <g class="bit" data-bit="scarf" transform="translate(72 168) scale(1.300 1)">${SCARF}</g>
    <g class="bit" data-bit="hat" transform="translate(78 -33) scale(1.200)">${HAT}</g>
  </svg>`);
  Object.assign(el.style, { left: '490px', top: `${GROUND - 364}px`, zIndex: '5', overflow: 'visible' });
  return el;
}

/**
 * The Snow Party. Nana Owl gives two presents. The friend's is a drum; the chimp's is mittens, and it
 * wanted a drum. Stop, hug, and choose to say thank you, then tell a friend how it really felt:
 * the feeling is never wrong and nobody pretends to like the present. Then the mittens turn out to be
 * handy for building a snow chimp, and the chimp would still like a drum.
 */
export async function snowScene(ctx: Ctx) {
  const players = session.players;
  const duo = players.length === 2;
  ctx.root.append(backdrop('snow'));
  // slow snow, behind everybody
  ctx.root.append(h('div', { class: 'abs snowfall' }, ...Array.from({ length: 28 }, () => {
    const f = h('i');
    const size = rand(7, 15);
    const secs = rand(13, 22);
    Object.assign(f.style, { left: `${rand(0, 1270)}px`, width: `${size}px`, height: `${size}px`, animationDuration: `${secs}s`, animationDelay: `${-rand(0, secs)}s` });
    return f;
  })));
  banners(ctx, players);
  homeButton(ctx);

  const leftP = players[0];
  const rightP = duo ? players[1] : other(players[0]);
  const L: Actor = { p: leftP, chimp: makeChimp(ctx, leftP, HOME, GROUND, SIZE), ux: 320, human: true };
  const R: Actor = { p: rightP, chimp: makeChimp(ctx, rightP, 1280 - HOME, GROUND, SIZE, true), ux: duo ? 960 : 320, human: duo };
  const actors = [L, R];
  actors.forEach((a) => (a.chimp.el.style.zIndex = '7'));
  // who gets the mittens swaps each time they play
  const lead = duo && (leftP.plays.snow ?? 0) % 2 === 1 ? R : L;
  const friend = lead === L ? R : L;
  const mx = (x: number, a: Actor) => (a === L ? x : 1280 - x);
  const walk = (a: Actor, cx: number, ms = 700) => glide(a.chimp.el, cx - SIZE / 2, GROUND - a.chimp.el.offsetHeight, ms, 'ease-in-out');
  const nana = owl(ctx, 640, 640, 214);

  /** Something on the snow, with a touch area of at least 2 cm. */
  const thing = (pic: Element, cx: number, cy: number, test: string, box = 140) => {
    const el = h('div', { class: 'abs pop-in thing', 'data-test': test }, pic);
    Object.assign(el.style, { left: `${cx - box / 2}px`, top: `${cy - box / 2}px`, width: `${box}px`, height: `${box}px`, zIndex: '6' });
    ctx.root.append(el);
    return el;
  };

  /* ---------- 1. two presents, one each ---------- */
  sfx.chime();
  const gifts = new Map(actors.map((a, i) => [a, thing(parcel(['#5b8def', '#c77dff'][i], ['#ffd45e', '#fff3c4'][i], 136), 640, 560, `gift-${a.p.id}`)]));
  const given = ctx.say('x.intro', nana);
  await ctx.wait(500);
  await Promise.all(actors.map((a) => moveTo(gifts.get(a)!, mx(GIFT, a), 668, 900, 'ease-in-out')));
  await given;
  // only the chimp that goes first bounces, and only its present wiggles, so "this chimp" is plain to see
  // (excited, but not taken over: no red glow)
  friend.chimp.setMood('excited');
  friend.chimp.setAura(0);
  if (friend.human) gifts.get(friend)!.classList.add('nudge');
  await ctx.say('x.turns', nana);

  /** The wrapping comes off and what was inside pops up in its place. */
  const unwrap = async (a: Actor, inside: Element, test: string) => {
    const g = gifts.get(a)!;
    g.classList.remove('nudge', 'tappable');
    g.classList.add('settled', 'fade-out');
    sfx.pop();
    sparkles(ctx.root, mx(GIFT, a), 650, 5);
    const it = thing(inside, mx(GIFT, a), 668, test);
    await ctx.wait(450);
    g.remove();
    return it;
  };
  const open = async (a: Actor, line: string) => {
    const g = gifts.get(a)!;
    if (!a.human) return ctx.wait(1500);
    g.classList.add('tappable');
    await forOne(ctx, a, () => ctx.prompt(line, [g], ctx.tap(g)));
  };

  /* ---------- 2. the friend goes first; whoever is waiting cheers ---------- */
  const crowd = cheerers(ctx, actors, HOORAY);
  crowd.start([lead], friend);
  // a present tapped before its turn is not dead: its chimp cheers for the friend instead
  // (for a child playing alone, the friend's present does the same)
  for (const g of [gifts.get(lead)!, ...(friend.human ? [] : [gifts.get(friend)!])]) {
    g.style.pointerEvents = 'auto';
    ctx.on(g, () => crowd.has(lead) && crowd.cheer(lead));
  }
  lead.chimp.el.classList.add('nudge');
  await forOne(ctx, lead, () => ctx.say('sh.cheer'));
  await open(friend, 'x.open');
  lead.chimp.el.classList.remove('nudge');
  const drum = await unwrap(friend, emoji('drum', 116), 'drum');
  friend.chimp.setMood('joy');
  sfx.drum();
  drum.classList.add('hop');
  await ctx.say('x.drum', friend.chimp);
  // from here the drum is quiet: it must not feel like showing off
  drum.classList.remove('hop');
  friend.chimp.setMood('happy');
  crowd.stop();

  /* ---------- 3. oh ---------- */
  crowd.start([friend], lead);
  if (!friend.human) crowd.cheer(friend);
  await open(lead, 'x.now');
  crowd.stop();
  const mitts = await unwrap(lead, mittens(), 'mittens');
  lead.chimp.setMood('oops');
  lead.chimp.setAura(0);
  // wide eyes and an "oh": the friend minds. (The calm face, beside the drum, looks pleased with itself.)
  friend.chimp.setMood('oops');
  friend.chimp.setAura(0);
  await ctx.wait(500);
  lead.chimp.setMood('sad');
  sfx.sad();
  await ctx.say('x.mittens', lead.chimp);

  // the friend's child is not left idle: a tap on their chimp shows it cares. Nothing waits for it.
  const care = cheerers(ctx, actors, CARES);
  care.start([friend], lead);
  // a tap on the drum does the same. It makes no drum noise: this is not the moment for it.
  drum.style.pointerEvents = 'auto';
  ctx.on(drum, () => care.has(friend) && care.cheer(friend));
  if (friend.human) {
    friend.chimp.el.classList.add('nudge');
    await forOne(ctx, friend, () => ctx.say('f.wait'));
  } else care.cheer(friend);

  /* ---------- 4. stop, hug: the chimp is calmer, and still sad ---------- */
  await stopStep(ctx, [lead]);
  await hugStep(ctx, [lead], 'r.hug', 'sorry');
  await ctx.say('x.feel');

  /* ---------- 5. choose ---------- */
  await chooseStep(ctx, lead, [
    {
      id: 'throw', pic: throwPic(), line: 'x.c.throw',
      bad: async () => {
        // deliberately dull: the mittens flop over, and Nana Owl is sad as well
        lead.chimp.setMood('sad');
        sfx.drop();
        mitts.classList.add('flopped');
        nana.el.classList.add('glum');
        const face = h('div', { class: 'want glum-face pop-in' }, emoji('sad', 66));
        Object.assign(face.style, { left: `${lead === L ? 716 : 452}px`, top: '376px' });
        ctx.root.append(face);
        await ctx.say('x.throw.result');
        await ctx.say('x.throw.result2');
        face.remove();
        nana.el.classList.remove('glum');
        mitts.classList.remove('flopped');
        lead.chimp.setMood('sorry');
      },
    },
    { id: 'thanks', pic: thanksPic(), line: 'x.c.thanks' },
  ]);

  /* ---------- 6. thank you: heard first, then time to say it ---------- */
  lead.chimp.setMood('calm');
  await ctx.say('x.thanks', lead.chimp);
  await forOne(ctx, lead, async () => {
    const done = sayCue(ctx, lead.p, lead.chimp.el, 'Thank you!');
    await ctx.say('x.say');
    await ctx.wait(3000);
    done();
  });
  sfx.heart();
  hearts(ctx.root, 640, 480, 4);
  await ctx.say('x.owl', nana);

  /* ---------- 7. and the truth, to a friend ---------- */
  await Promise.all([moveTo(mitts, mx(90, lead), 668, 600, 'ease-in-out'), walk(friend, mx(HOME + 200, lead), 900)]);
  lead.chimp.setMood('sorry');
  friend.chimp.setMood('happy'); // awake and listening
  await ctx.say('x.tell', lead.chimp);
  friend.chimp.act('nod', 500);
  await ctx.say('f.understand', friend.chimp);
  care.stop();
  friend.chimp.el.classList.remove('nudge');
  sfx.heart();
  hearts(ctx.root, mx(HOME + 100, lead), 560, 4);
  lead.chimp.setMood('calm');

  /* ---------- 8. mittens on, and out into the snow ---------- */
  mitts.classList.add('tappable');
  await forOne(ctx, lead, () => ctx.prompt('x.mit', [mitts], ctx.tap(mitts)));
  mitts.classList.add('settled');
  sfx.pop();
  const c = centreOf(lead.chimp.el);
  await moveTo(mitts, c.x, c.y + 60, 400, 'ease-in-out');
  mitts.remove();
  wearMittens(lead.chimp.el);
  lead.chimp.setMood('happy');
  lead.chimp.act('jump', 600);
  sfx.chime();
  // everybody makes room in the middle: Nana Owl and the drum stand back to watch
  void glide(nana.el, mx(350, lead) - nana.el.offsetWidth / 2, 548 - nana.el.offsetHeight, 900, 'ease-in-out');
  void moveTo(drum, mx(930, lead), 500, 900, 'ease-in-out');
  drum.style.zIndex = '2';
  await Promise.all([walk(lead, mx(125, lead)), walk(friend, mx(1155, lead), 1000)]);
  await build();

  /* ---------- 9. warm hands, and the wish is still there ---------- */
  actors.forEach((a) => a.chimp.setMood('joy'));
  sfx.yay();
  sparkles(ctx.root, 640, 500, 7);
  await ctx.wait(900);
  lead.chimp.setMood('happy');
  await ctx.say('x.better', lead.chimp);
  await ctx.say('x.done');
  await ctx.say('x.bye', nana);
  players.forEach((p) => notePlay(p, 'snow'));
  await missionCard(ctx, 'mission.snow', [
    { pic: 'hand', word: 'Stop', say: 'ms.stop' },
    { pic: 'heart', word: 'Thank you', say: 'ms.manners.3' },
    { pic: 'speech', word: 'Tell', say: 'ms.snow.3' },
  ]);
  go('disco');

  /**
   * Building the snow chimp. It cannot go wrong: a tap anywhere adds snow, first to one big ball and
   * then to the other, and then a tap puts on the nearest thing that is waiting. There is no clock.
   * Each child's side throws one snowball at a time, so one quick child cannot build it all alone.
   */
  async function build() {
    const figure = snowChimp();
    ctx.root.append(figure);
    const [body, head] = ['.body', '.head'].map((s) => figure.querySelector<SVGElement>(s)!);
    const piles = [400, 880].map((x, i) => {
      const p = thing(svg(`<svg viewBox="0 0 190 130" width="190" height="130" aria-hidden="true"><path d="M8 118 Q14 70 52 66 Q62 22 100 26 Q136 28 142 66 Q178 72 184 118 Q96 132 8 118 Z" fill="#fff" stroke="#8fb0de" stroke-width="4"/><g fill="#dbe8fb"><circle cx="70" cy="92" r="17"/><circle cx="118" cy="98" r="19"/><circle cx="98" cy="62" r="15"/></g></svg>`), x, 670, `snow-${i ? 'right' : 'left'}`, 190);
      p.classList.add('tappable');
      return p;
    });
    const need = duo ? 12 : 10; // snowballs for each of the two big balls
    let landed = 0;
    let bits: HTMLElement[] = [];
    const busy = [false, false];
    const saved: { x: number; y: number }[][] = [[], []];
    let finish!: () => void;
    const built = new Promise<void>((res) => (finish = res));

    const grow = () => {
      const size = (n: number) => (n <= 0 ? 0 : 0.3 + 0.7 * Math.min(1, n / need));
      body.style.transform = `scale(${size(landed)})`;
      head.style.transform = `scale(${size(landed - need)})`;
      if (landed === need || landed === need * 2) sfx.chime();
      if (landed === need * 2) layOut();
    };
    /** Both balls are made: the piles make way for the eyes, the hat and the scarf. */
    const layOut = () => {
      piles.forEach((p) => {
        p.classList.remove('nudge');
        p.classList.add('settled', 'fade-out');
      });
      bits = (Object.keys(BITS) as Bit[]).map((id) => {
        const b = BITS[id];
        const el = thing(svg(`<svg viewBox="0 0 120 100" width="${b.size}" height="${(b.size * 100) / 120}" style="overflow:visible" aria-hidden="true">${b.art}</svg>`), b.x, b.y, `bit-${id}`, 132);
        el.classList.add('tappable', 'nudge');
        el.dataset.bit = id;
        return el;
      });
    };
    const putOn = async (el: HTMLElement) => {
      bits = bits.filter((b) => b !== el);
      el.classList.remove('nudge', 'pop-in');
      el.classList.add('settled');
      sfx.pop();
      const spot = { eyeL: [619, 468], eyeR: [661, 468], hat: [640, 390], scarf: [640, 575] }[el.dataset.bit as Bit];
      await moveTo(el, spot[0], spot[1], 500, 'ease-in-out');
      el.remove();
      figure.querySelector(`[data-bit="${el.dataset.bit}"]`)!.classList.add('on');
      sfx.place();
      if (figure.querySelectorAll('.bit.on').length === 4) finish();
    };
    const roll = async (side: number, from: { x: number; y: number }) => {
      busy[side] = true;
      const ball = h('div', { class: 'abs snowball' });
      Object.assign(ball.style, { left: `${from.x - 26}px`, top: `${from.y - 26}px` });
      ctx.root.append(ball);
      await moveTo(ball, 640, landed < need ? 640 : 490, 700, 'ease-in-out');
      ball.remove();
      busy[side] = false;
      if (!ctx.alive || landed >= need * 2) return;
      landed++;
      sfx.snow();
      grow();
      // a small squash as it lands, so every snowball can be seen to count
      figure.classList.remove('plump');
      void figure.getBoundingClientRect();
      figure.classList.add('plump');
      const next = saved[side].shift();
      if (next && landed < need * 2) void roll(side, next);
    };
    ctx.on(ctx.root, (e) => {
      if ((e.target as Element).closest?.('.home-btn')) return;
      ctx.poke(); // busy building: the prompt does not repeat over the child
      const at = toStage(e);
      const side = at.x < 640 ? 0 : 1;
      if (landed >= need * 2) {
        const near = nearestTo(e, bits);
        if (near) void putOn(near);
        return;
      }
      // every tap answers straight away; a tap while a snowball is on its way is saved up
      sfx.snow();
      const flake = h('div', { class: 'abs snow-puff' });
      Object.assign(flake.style, { left: `${at.x - 40}px`, top: `${at.y - 40}px` });
      ctx.root.append(flake);
      setTimeout(() => flake.remove(), 500);
      const helper = duo ? actors[side] : L;
      helper.chimp.act('nod', 400);
      if (!busy[side]) void roll(side, at);
      else if (saved[side].length < 2) saved[side].push(at);
    });
    // a friend with no child behind it helps too, in its own time
    if (!duo) (async () => {
      while (landed < need * 2) {
        await ctx.wait(3200);
        if (!busy[1] && landed < need * 2) {
          R.chimp.act('nod', 400);
          void roll(1, { x: 880, y: 650 });
        }
      }
    })().catch(() => {});
    await ctx.prompt('x.build', piles, built);
    await ctx.wait(400);
  }
}
