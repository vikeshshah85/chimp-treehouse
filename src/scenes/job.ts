import { backdrop, emoji, type EmojiName } from '../art/emoji';
import { h, svg } from '../core/dom';
import { go, type Ctx } from '../core/scene';
import { sfx } from '../core/sfx';
import { notePlay, session } from '../core/store';
import { banners, centreOf, hearts, homeButton, makeChimp, missionCard, moveTo, nearestTo, owl, sayCue, sparkles, tapItem } from '../ui/parts';
import { type Actor, cheerers, chooseStep, forOne, hugStep, stopStep } from '../ui/routine';

const TOYS: EmojiName[] = ['ball', 'teddy', 'bricks', 'book', 'crayon', 'paint', 'train', 'puzzle'];
/** Where the toys lie: four on the left half of the floor, four on the right. */
const SPOTS: [number, number][] = [[85, 560], [95, 690], [470, 548], [490, 678], [1195, 560], [1185, 690], [810, 548], [790, 678]];
const BOX_X = 640;
const CHEERS = ['Come on!', "Let's go!", 'You can do it!'];

/* ---------- boots, coat and scarf: one picture to hang on the peg, one for the chimp to wear ---------- */
type Garment = 'boots' | 'coat' | 'scarf';
const GARMENTS: Garment[] = ['boots', 'coat', 'scarf'];
const RED = '#e8483f';
const RED_DARK = '#b3342c';
const YELLOW = '#ffcf3f';
const YELLOW_DARK = '#eaa91a';
const TEAL = '#3fb8af';
/** On the peg (a 100 x 100 picture). */
const HUNG: Record<Garment, string> = {
  boots: `<g fill="${RED}"><rect x="14" y="10" width="28" height="62" rx="9"/><ellipse cx="27" cy="76" rx="25" ry="15"/>
      <rect x="58" y="10" width="28" height="62" rx="9"/><ellipse cx="73" cy="76" rx="25" ry="15"/></g>
    <g fill="#ffd8d2"><rect x="14" y="10" width="28" height="12" rx="6"/><rect x="58" y="10" width="28" height="12" rx="6"/></g>
    <g stroke="${RED_DARK}" stroke-width="4" fill="none" stroke-linecap="round"><path d="M6 84 q21 10 42 0"/><path d="M52 84 q21 10 42 0"/></g>`,
  coat: `<g fill="${YELLOW}"><path d="M31 22 L6 62 L21 72 L38 46 Z"/><path d="M69 22 L94 62 L79 72 L62 46 Z"/>
      <path d="M30 20 Q50 8 70 20 L79 90 Q50 98 21 90 Z"/></g>
    <path d="M38 14 Q50 30 62 14 Q50 6 38 14 Z" fill="${YELLOW_DARK}"/>
    <path d="M50 26 V93" stroke="${YELLOW_DARK}" stroke-width="4" stroke-linecap="round"/>
    <g fill="#fff"><circle cx="58" cy="42" r="4"/><circle cx="58" cy="58" r="4"/><circle cx="58" cy="74" r="4"/></g>`,
  scarf: `<path d="M56 40 L50 88 L72 92 L78 44 Z" fill="${TEAL}"/>
    <ellipse cx="50" cy="30" rx="31" ry="15" fill="none" stroke="${TEAL}" stroke-width="17"/>
    <g stroke="#fff" stroke-width="5" stroke-linecap="round"><path d="M56 62 l17 3"/><path d="M54 75 l17 3"/></g>
    <g stroke="${TEAL}" stroke-width="4" stroke-linecap="round"><path d="M53 90 l-1 8"/><path d="M61 91 l-1 8"/><path d="M69 93 l-1 8"/></g>`,
};
/** On the chimp (in the puppet's own coordinates, so it moves with the body). */
const WORN: Record<Garment, string> = {
  boots: `<g fill="${RED}"><rect x="65" y="191" width="26" height="26" rx="7"/><ellipse cx="77" cy="217" rx="24" ry="12.500"/>
      <rect x="109" y="191" width="26" height="26" rx="7"/><ellipse cx="123" cy="217" rx="24" ry="12.500"/></g>
    <g fill="#ffd8d2"><rect x="65" y="191" width="26" height="8" rx="4"/><rect x="109" y="191" width="26" height="8" rx="4"/></g>`,
  coat: `<g fill="${YELLOW}"><path d="M70 131 Q49 150 50 176 Q51 199 62 211 L89 214 L91 140 Q81 131 70 131 Z"/>
      <path d="M130 131 Q151 150 150 176 Q149 199 138 211 L111 214 L109 140 Q119 131 130 131 Z"/></g>
    <g stroke="${YELLOW_DARK}" stroke-width="3.500" stroke-linecap="round" fill="none"><path d="M90 142 L88 212"/><path d="M110 142 L112 212"/></g>
    <g fill="#fff"><circle cx="81" cy="162" r="3.500"/><circle cx="80" cy="184" r="3.500"/></g>`,
  scarf: `<g fill="${TEAL}"><path d="M116 142 L134 138 L141 178 L123 182 Z"/><path d="M63 130 Q100 149 137 130 L139 143 Q100 164 61 143 Z"/></g>
    <g stroke="#fff" stroke-width="3.500" stroke-linecap="round"><path d="M122 160 l16 -3.500"/><path d="M124 171 l16 -3.500"/></g>`,
};

/** Put a garment on a chimp. Boots go under the coat and the scarf on top, whatever order they arrive in. */
function wear(chimpEl: HTMLElement, what: Garment) {
  const rig = chimpEl.querySelector('.rig')!;
  let all = rig.querySelector('.wear');
  if (!all) {
    all = svg(`<svg><g class="wear">${GARMENTS.map((g) => `<g class="wear-${g}"></g>`).join('')}</g></svg>`).firstElementChild!;
    rig.insertBefore(all, rig.querySelector('.arm.l'));
  }
  const slot = all.querySelector(`.wear-${what}`)!;
  slot.replaceChildren(...svg(`<svg>${WORN[what]}</svg>`).childNodes);
  chimpEl.classList.add(`wears-${what}`);
}

/**
 * Habit 10, doing what you have to do. It is time to tidy up before going out to play, and the
 * chimp says "later". Stop, hug, choose to do it now: first the job, then the fun. The toys go in
 * the box, boots and coats go on, and the fun that follows is the disco.
 */
export async function jobScene(ctx: Ctx) {
  const players = session.players;
  const duo = players.length === 2;
  ctx.root.append(backdrop('toyroom'));
  banners(ctx, players);
  homeButton(ctx);

  // the door to the garden: shut until the jobs are done
  const door = h('div', { class: 'abs garden-door' }, h('div', { class: 'pane' }), h('div', { class: 'knob' }));
  ctx.root.append(door);
  const nana = owl(ctx, 800, 512, 170);

  const actors: Actor[] = players.map((p, i) => ({
    p,
    chimp: makeChimp(ctx, p, i === 0 ? 300 : 980, 745, 210, i === 1),
    ux: duo ? (i === 0 ? 320 : 960) : 640,
    human: true,
  }));
  actors.forEach((a) => (a.chimp.el.style.zIndex = '7'));
  // who chooses swaps each time they play
  const lead = actors[(players[0].plays.job ?? 0) % actors.length];
  const second = actors.find((a) => a !== lead) ?? lead;

  /* ---------- the toy box, with its lid open ---------- */
  const boxBack = h('div', { class: 'abs toybox-back' });
  const lid = h('div', { class: 'abs toybox-lid open' });
  const boxFront = h('div', { class: 'abs toybox-front' }, emoji('star', 54));
  ctx.root.append(boxBack, lid, boxFront);

  /* ---------- the mess ---------- */
  let tidying = false;
  const toys = TOYS.map((pic, i) => {
    const t = tapItem(pic, 88, SPOTS[i][0], SPOTS[i][1], `toy-${i}`);
    t.style.zIndex = '6';
    t.style.animationDelay = `${i * 0.05}s`;
    t.style.transform = `rotate(${[-14, 9, -7, 16, 12, -10, 8, -15][i]}deg)`;
    ctx.root.append(t);
    return t;
  });

  /* ---------- the story ---------- */
  sfx.chime();
  await ctx.say('j.owl', nana);
  // tidying is everybody's job, so every chimp says "later" and every child has a Stop and a Hug
  actors.forEach((a) => a.chimp.setMood('grumpy'));
  sfx.uhoh();
  await ctx.say('j.later', lead.chimp);

  await stopStep(ctx, actors);
  await hugStep(ctx, actors);
  await ctx.say('j.feel');

  // one child chooses; the other has a job too: cheering their friend on
  const crowd = cheerers(ctx, actors, CHEERS);
  if (duo) {
    crowd.start([second], lead);
    second.chimp.el.classList.add('nudge');
    await forOne(ctx, second, () => ctx.say('sh.cheer'));
  }
  await chooseStep(ctx, lead, [
    {
      // a ball, not the teddy: the teddy is this place's picture in the treehouse, so it must not also mean "later"
      id: 'later', pic: 'ball', line: 'j.c.later',
      bad: async () => {
        // deliberately dull: nothing moves. The mess is still there and Nana Owl is still waiting.
        lead.chimp.setMood('sad');
        await ctx.say('j.later.result');
        await ctx.say('j.later.result2');
        lead.chimp.setMood('oops');
      },
    },
    { id: 'now', pic: 'broom', line: 'j.c.now' },
  ]);

  // the child hears the words first, then has time to say them
  lead.chimp.setMood('happy');
  await ctx.say('j.first', lead.chimp);
  await forOne(ctx, lead, async () => {
    const done = sayCue(ctx, lead.p, lead.chimp.el, 'First the job!');
    await ctx.say('j.say');
    await ctx.wait(3000);
    done();
  });
  crowd.stop();
  second.chimp.el.classList.remove('nudge');
  actors.forEach((a) => a.chimp.setMood('happy'));

  // ----- job one: the toys go in the box -----
  let put = 0;
  const peeking: HTMLElement[] = [];
  const tidied = new Promise<void>((res) => {
    const waiting = new Set(toys);
    toys.forEach((el) => {
      ctx.on(el, async (e) => {
        // the toy nearest the finger is the one that goes in the box
        const t = tidying && waiting.has(el) ? nearestTo(e, [...waiting]) : undefined;
        if (!t) return;
        waiting.delete(t);
        t.classList.remove('nudge', 'pop-in');
        t.classList.add('settled');
        t.style.transform = '';
        sfx.pop();
        await moveTo(t, BOX_X, 578, 420);
        sfx.tidy(put);
        t.remove();
        // the toy can still be seen in the box, so the box fills up
        const kept = emoji(TOYS[toys.indexOf(t)], 50, 'abs');
        const n = peeking.length;
        Object.assign(kept.style, { left: `${BOX_X - 25 + [-52, -17, 18, 52, -35, 0, 35, 0][n % 8]}px`, top: `${556 - [0, 6, 0, 6, 22, 26, 22, 44][n % 8]}px`, zIndex: '5', pointerEvents: 'none', transition: 'top .5s ease-in' });
        ctx.root.append(kept);
        peeking.push(kept);
        if (++put === toys.length) res();
      });
    });
  });
  tidying = true;
  await ctx.prompt('j.tidy', toys, tidied);
  // the lid shuts and the room sparkles
  peeking.forEach((k) => (k.style.top = '600px'));
  lid.classList.remove('open');
  await ctx.wait(450);
  peeking.forEach((k) => k.remove());
  sfx.place();
  sfx.sparkle();
  sparkles(ctx.root, 640, 560, 6);
  sparkles(ctx.root, 250, 600, 4);
  sparkles(ctx.root, 1030, 600, 4);
  actors.forEach((a) => a.chimp.setMood('joy'));
  await ctx.say('j.tidied', nana);
  actors.forEach((a) => a.chimp.setMood('happy'));

  // ----- job two: the same habit again, this time with no fuss -----
  // The clothes are on the pegs, and can be tapped, from the moment Nana Owl names the job:
  // a child who starts straight away is doing exactly what the habit asks, so nothing makes them wait.
  const clothes: { el: HTMLElement; who: Actor; what: Garment }[] = [];
  actors.forEach((a) => {
    const cx = centreOf(a.chimp.el).x < 640 ? 230 : 1050;
    const rail = h('div', { class: 'abs peg-rail pop-in' }, ...[0, 1, 2].map(() => h('i')));
    rail.style.left = `${cx - 175}px`;
    ctx.root.append(rail);
    GARMENTS.forEach((what, k) => {
      const el = h('div', { class: 'abs tappable pop-in garment', 'data-test': `wear-${a.p.id}-${what}` }, svg(`<svg viewBox="0 0 100 100" width="112" height="112" aria-hidden="true">${HUNG[what]}</svg>`));
      Object.assign(el.style, { left: `${cx + (k - 1) * 130 - 65}px`, top: '236px', animationDelay: `${k * 0.08}s` });
      ctx.root.append(el);
      clothes.push({ el, who: a, what });
    });
  });
  sfx.pop();
  let on = 0;
  const dressed = new Promise<void>((res) => {
    const waiting = new Set(clothes.map((c) => c.el));
    clothes.forEach(({ el }) => {
      ctx.on(el, async (e) => {
        // the thing nearest the finger is the one that is put on, and it goes on the chimp it hangs beside
        const hit = waiting.has(el) ? nearestTo(e, [...waiting]) : undefined;
        const c = clothes.find((x) => x.el === hit);
        if (!c) return;
        waiting.delete(c.el);
        c.el.classList.remove('nudge', 'pop-in');
        c.el.classList.add('settled');
        c.el.style.zIndex = '12';
        sfx.pop();
        const at = centreOf(c.who.chimp.el);
        await moveTo(c.el, at.x, at.y + { boots: 90, coat: 40, scarf: 10 }[c.what], 420);
        c.el.remove();
        wear(c.who.chimp.el, c.what);
        sfx.place();
        c.who.chimp.act('nod', 500);
        if (++on === clothes.length) res();
      });
    });
  });
  const started = Promise.race([dressed, ...clothes.map((c) => ctx.tap(c.el))]);
  await Promise.race([ctx.say('j.ready', nana), dressed]);
  second.chimp.act('jump', 600);
  await Promise.race([ctx.say('j.now', second.chimp), dressed]);
  // the instruction is only spoken to children who have not already begun
  const begun = await Promise.race([started.then(() => true), ctx.wait(0, true).then(() => false)]);
  await ctx.prompt('j.dress', clothes.map((c) => c.el), dressed, undefined, begun);

  actors.forEach((a) => a.chimp.setMood('joy'));
  sfx.yay();
  hearts(ctx.root, 640, 420, 6);
  await ctx.say('j.proud', lead.chimp);
  // the door opens: the fun comes after the job
  door.classList.add('open');
  sfx.whoosh();
  await ctx.say('j.out', nana);
  actors.forEach((a) => a.chimp.setMood('proud'));
  await ctx.say('j.done');
  players.forEach((p) => notePlay(p, 'job'));
  await missionCard(ctx, 'mission.job', [
    { pic: 'hand', word: 'Stop', say: 'ms.stop' },
    { pic: 'broom', word: 'Job first', say: 'ms.job.2' },
    { pic: 'music', word: 'Then fun', say: 'ms.job.3' },
  ]);
  go('disco');
}
