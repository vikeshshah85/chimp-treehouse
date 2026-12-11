import { backdrop, emoji, type EmojiName } from '../art/emoji';
import { h } from '../core/dom';
import { go, type Ctx } from '../core/scene';
import { sfx } from '../core/sfx';
import { lockUntilTomorrow, notePlay, persist, save, session } from '../core/store';
import { lineText } from '../core/voice';
import { grownButton } from '../ui/grown';
import { banners, centreOf, hearts, homeButton, makeChimp, missionCard, moveTo, nearestTo, owl, sparkles, tapItem } from '../ui/parts';
import { type Actor, grumbleStep, hugStep, markStep, pickStep, stopStep } from '../ui/routine';

function actorsFor(ctx: Ctx) {
  const players = session.players;
  const duo = players.length === 2;
  const actors: Actor[] = players.map((p, i) => ({
    p,
    chimp: makeChimp(ctx, p, duo ? (i === 0 ? 220 : 1060) : 260, 745, 230, i === 1),
    ux: duo ? (i === 0 ? 320 : 960) : 900,
    human: true,
  }));
  return { players, duo, actors };
}

/**
 * Habit 8, when "no" means no. A little grumble, then stop, accept it, and make a new plan.
 */
export async function noScene(ctx: Ctx) {
  ctx.root.append(backdrop('room'));
  const { players, duo, actors } = actorsFor(ctx);
  banners(ctx, players);
  homeButton(ctx);
  const nana = owl(ctx, 640, 585, 250);

  // a little table with a plate of biscuits
  const table = h('div', { class: 'abs' });
  Object.assign(table.style, { left: '520px', top: '640px', width: '240px', height: '110px', background: '#b9783f', borderRadius: '22px 22px 12px 12px', boxShadow: 'inset 0 14px 0 #d39a5c, 0 8px 0 rgba(0,0,0,.15)', zIndex: '4' });
  const plate = h('div', { class: 'abs' });
  Object.assign(plate.style, { left: '535px', top: '618px', width: '210px', height: '44px', background: '#fff', borderRadius: '50%', boxShadow: '0 5px 0 rgba(0,0,0,.12)', zIndex: '5' });
  ctx.root.append(table, plate);

  const per = 2;
  const total = per * actors.length;
  let eaten = 0;
  const biscuits = Array.from({ length: total }, (_, i) => {
    const x = 640 + (i - (total - 1) / 2) * 50;
    const b = tapItem('biscuit', 76, x, 616 - (i % 2) * 14, 'biscuit');
    b.style.zIndex = '6';
    ctx.root.append(b);
    return b;
  });
  const allEaten = new Promise<void>((res) => {
    const waiting = new Set(biscuits);
    biscuits.forEach((el) => {
      ctx.on(el, async (e) => {
        // the biscuit nearest the finger is the one that is eaten
        const b = waiting.has(el) ? nearestTo(e, [...waiting]) : undefined;
        if (!b) return;
        waiting.delete(b);
        const i = biscuits.indexOf(b);
        b.classList.remove('nudge');
        const who = actors[duo ? (i < per ? 0 : 1) : 0];
        const c = centreOf(who.chimp.el);
        sfx.pop();
        await moveTo(b, c.x, c.y - 22, 420);
        b.remove();
        sfx.munch();
        who.chimp.setMood('joy');
        who.chimp.act('nod');
        if (++eaten === total) res();
      });
    });
  });
  await ctx.prompt('n.intro', biscuits, allEaten);

  // more? No.
  actors.forEach((a) => a.chimp.setMood('want'));
  sfx.uhoh();
  await ctx.say('n.more', actors[0].chimp);
  await ctx.say('n.keeper.no', nana);
  actors.forEach((a) => a.chimp.setMood('angry'));
  await ctx.say('n.want', actors[actors.length - 1].chimp);

  // 1 grumble, 2 stop and accept, 3 new plan
  await grumbleStep(ctx, actors, 'r.grumble');
  await stopStep(ctx, actors, 'r.enough');
  await hugStep(ctx, actors);
  await ctx.say('n.accept', actors[0].chimp);

  plate.remove();
  table.remove();
  const plans: { id: string; pic: EmojiName; line: string }[] = [
    { id: 'ball', pic: 'ball', line: 'n.p.ball' },
    { id: 'paint', pic: 'paint', line: 'n.p.paint' },
    { id: 'slide', pic: 'slide', line: 'n.p.slide' },
  ];
  markStep(ctx, 'choose');
  const picks = await pickStep(ctx, actors, plans, 'n.plan');
  markStep(ctx, 'done');
  actors.forEach((a, i) => {
    const plan = plans.find((p) => p.id === picks[i])!;
    const c = centreOf(a.chimp.el);
    // The new plan is something to play with, not just a picture: it wiggles, and every tap makes
    // it hop and the chimp jump. Nothing waits for it; the story carries on either way.
    const toy = tapItem(plan.pic, 120, c.x + (c.x < 640 ? 170 : -170), 662, `toy-${a.p.id}`);
    toy.style.zIndex = '7';
    toy.classList.add('nudge');
    ctx.on(toy, () => {
      toy.classList.remove('nudge', 'hop');
      void toy.offsetWidth;
      toy.classList.add('hop');
      a.chimp.act('jump', 600);
      sfx.boing();
    });
    ctx.root.append(toy);
    a.chimp.setMood('joy');
  });
  sfx.yay();
  await ctx.say('n.fun', actors[0].chimp);
  hearts(ctx.root, 640, 380, 6);
  await ctx.say('n.keeper.proud', nana);
  await ctx.say('n.done');
  players.forEach((p) => notePlay(p, 'no'));
  await missionCard(ctx, 'mission.no', [
    { pic: 'cross', word: 'Grumble', say: 'ms.no.1' },
    { pic: 'hand', word: 'Stop', say: 'ms.stop' },
    { pic: 'star', word: 'New plan', say: 'ms.no.3' },
  ]);
  go('disco');
}

const REAL_PLANS: { id: string; pic: EmojiName; line: string }[] = [
  { id: 'outside', pic: 'tree', line: 'e.p.outside' },
  { id: 'book', pic: 'book', line: 'e.p.book' },
  { id: 'build', pic: 'bricks', line: 'e.p.build' },
  { id: 'draw', pic: 'crayon', line: 'e.p.draw' },
  { id: 'hug', pic: 'cuddle', line: 'e.p.hug' },
  { id: 'help', pic: 'cook', line: 'e.p.help' },
];

/**
 * The end of every session is the "no means no" habit for real:
 * playtime is over, the chimps grumble, stop, accept it, and each child picks what to do next.
 */
export async function endingScene(ctx: Ctx) {
  const day = backdrop('hub');
  const night = backdrop('night');
  night.style.opacity = '0';
  night.style.transition = 'opacity 2.5s';
  const tint = h('div', { class: 'tint' });
  tint.style.opacity = '0.55';
  ctx.root.append(day, night, tint);
  const { players, actors } = actorsFor(ctx);
  banners(ctx, players);
  actors.forEach((a) => (a.ux = centreOf(a.chimp.el).x < 640 ? 320 : 960));
  if (actors.length === 1) actors[0].ux = 900;

  sfx.chime();
  await ctx.say('e.sun');
  const nana = owl(ctx, 640, 740, 300);
  await ctx.say('e.keeper', nana);
  actors.forEach((a) => a.chimp.setMood('want'));
  sfx.uhoh();
  await ctx.say('e.want', actors[0].chimp);

  await grumbleStep(ctx, actors, 'r.grumble');
  await stopStep(ctx, actors, 'r.enough');
  await hugStep(ctx, actors);
  await ctx.say('e.accept', actors[0].chimp);
  nana.el.classList.add('fade-out');

  markStep(ctx, 'choose');
  const picks = await pickStep(ctx, actors, REAL_PLANS, 'e.plan', 150);
  markStep(ctx, 'done');
  actors.forEach((a, i) => {
    a.p.plans.push({ t: Date.now(), plan: picks[i] });
    if (a.p.plans.length > 60) a.p.plans.shift();
    const plan = REAL_PLANS.find((p) => p.id === picks[i])!;
    const c = centreOf(a.chimp.el);
    const pic = emoji(plan.pic, 110, 'abs bob pop-in');
    Object.assign(pic.style, { left: `${c.x - 55}px`, top: `${c.y - 290}px`, zIndex: '29' });
    ctx.root.append(pic);
    a.chimp.setMood('proud');
  });
  sparkles(ctx.root, 640, 420, 8);
  sfx.yay();
  await ctx.wait(1200);

  // bedtime
  nana.el.remove();
  ctx.root.querySelector('.step-strip')?.remove();
  night.style.opacity = '1';
  tint.style.opacity = '0';
  actors.forEach((a) => a.chimp.setMood('sleepy'));
  const lamp = emoji('lamp', 130, 'abs tappable pop-in');
  lamp.style.pointerEvents = 'auto';
  lamp.dataset.test = 'lamp';
  Object.assign(lamp.style, { left: '575px', top: '330px', zIndex: '27', filter: 'drop-shadow(0 0 30px #ffe680)' });
  ctx.root.append(lamp);
  await ctx.prompt('e.light', [lamp], ctx.tap(lamp));
  sfx.drop();
  lamp.remove();
  const dark = h('div', { class: 'dark' });
  ctx.root.append(dark);
  requestAnimationFrame(() => dark.classList.add('on'));

  // remember the session, then the chimps sleep until tomorrow
  save.sessions.push({ t: Date.now(), who: players.map((p) => p.id), mins: Math.round((Date.now() - session.startedAt) / 60000) });
  if (save.sessions.length > 120) save.sessions.shift();
  session.active = false;
  persist();
  lockUntilTomorrow();

  const plansText = actors.map((a, i) => `${a.p.name}: ${lineText(REAL_PLANS.find((p) => p.id === picks[i])!.line)}`).join('   ');
  ctx.root.append(h('div', { class: 'goodnight' }, 'Night night!', h('small', null, plansText)));
  grownButton(ctx);
  sfx.snore();
  await ctx.say('e.night');
  await ctx.wait(6000);
  go('start');
}
