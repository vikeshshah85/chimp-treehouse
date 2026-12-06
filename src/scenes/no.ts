import { art, backdrop, emoji, type EmojiName } from '../art/emoji';
import { h } from '../core/dom';
import { glide } from '../core/input';
import { go, type Ctx } from '../core/scene';
import { sfx } from '../core/sfx';
import { lockUntilTomorrow, notePlay, persist, save, session } from '../core/store';
import { lineText } from '../core/voice';
import { grownButton } from '../ui/grown';
import { banners, centreOf, hearts, homeButton, makeChimp, missionCard, sparkles } from '../ui/parts';
import { type Actor, grumbleStep, hugStep, pickStep, stopStep } from '../ui/routine';

function owl(ctx: Ctx, cx: number, footY: number, size = 300) {
  const el = art('owl.webp', 'bob pop-in');
  Object.assign(el.style, { left: `${cx - size / 2}px`, top: `${footY - size}px`, width: `${size}px`, height: `${size}px`, objectFit: 'contain', zIndex: '2' });
  ctx.root.append(el);
  return { el, talk(_on: boolean) {} };
}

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
  const nana = owl(ctx, 640, 650, 290);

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
    const b = emoji('biscuit', 76, 'abs tappable pop-in');
    b.style.pointerEvents = 'auto';
    b.dataset.test = 'biscuit';
    const x = 640 + (i - (total - 1) / 2) * 50;
    Object.assign(b.style, { left: `${x - 38}px`, top: `${578 - (i % 2) * 14}px`, zIndex: '6' });
    ctx.root.append(b);
    return b;
  });
  const allEaten = new Promise<void>((res) => {
    biscuits.forEach((b, i) => {
      let gone = false;
      ctx.on(b, async () => {
        if (gone) return;
        gone = true;
        b.classList.remove('nudge');
        const who = actors[duo ? (i < per ? 0 : 1) : 0];
        const c = centreOf(who.chimp.el);
        sfx.pop();
        await glide(b, c.x - 38, c.y - 60, 420);
        b.remove();
        sfx.munch();
        who.chimp.setMood('joy');
        who.chimp.act('nod');
        if (++eaten === total) res();
      });
    });
  });
  await ctx.prompt('n.intro', biscuits, allEaten);
  await ctx.say('n.yum', actors[0].chimp);

  // more? No.
  actors.forEach((a) => a.chimp.setMood('want'));
  sfx.uhoh();
  await ctx.say('n.more', actors[0].chimp);
  await ctx.say('n.keeper.no', nana);
  actors.forEach((a) => a.chimp.setMood('angry'));
  await ctx.say('n.want', actors[actors.length - 1].chimp);

  // 1 grumble, 2 stop and accept, 3 new plan
  await grumbleStep(ctx, actors, 'n.grumble');
  await stopStep(ctx, actors, 'n.enough');
  await hugStep(ctx, actors, 'n.hug');
  await ctx.say('n.accept', actors[0].chimp);

  plate.remove();
  table.remove();
  const plans: { id: string; pic: EmojiName; line: string }[] = [
    { id: 'ball', pic: 'ball', line: 'n.p.ball' },
    { id: 'paint', pic: 'paint', line: 'n.p.paint' },
    { id: 'slide', pic: 'slide', line: 'n.p.slide' },
  ];
  const picks = await pickStep(ctx, actors, plans, 'n.plan');
  actors.forEach((a, i) => {
    const plan = plans.find((p) => p.id === picks[i])!;
    const c = centreOf(a.chimp.el);
    const toy = emoji(plan.pic, 120, 'abs bob pop-in');
    Object.assign(toy.style, { left: `${c.x + (c.x < 640 ? 110 : -230)}px`, top: '600px', zIndex: '7' });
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
    { pic: 'cross', word: 'Grumble' },
    { pic: 'hand', word: 'Stop' },
    { pic: 'star', word: 'New plan' },
  ]);
  go('disco');
}

const REAL_PLANS: { id: string; pic: EmojiName; line: string }[] = [
  { id: 'outside', pic: 'tree', line: 'e.p.outside' },
  { id: 'book', pic: 'book', line: 'e.p.book' },
  { id: 'build', pic: 'bricks', line: 'e.p.build' },
  { id: 'draw', pic: 'crayon', line: 'e.p.draw' },
  { id: 'cuddle', pic: 'cuddle', line: 'e.p.cuddle' },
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
  tint.style.opacity = '0.7';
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

  await grumbleStep(ctx, actors, 'e.grumble');
  await stopStep(ctx, actors, 'e.stop');
  await hugStep(ctx, actors, 'e.hug');
  await ctx.say('e.accept', actors[0].chimp);
  nana.el.classList.add('fade-out');

  const picks = await pickStep(ctx, actors, REAL_PLANS, 'e.plan', 150);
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
