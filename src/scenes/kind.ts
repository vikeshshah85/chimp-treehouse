import { backdrop, emoji } from '../art/emoji';
import { glide } from '../core/input';
import { go, type Ctx } from '../core/scene';
import { sfx } from '../core/sfx';
import { notePlay, session } from '../core/store';
import { banners, centreOf, hearts, homeButton, makeChimp, missionCard, moveTo, nearestTo, sparkles, tapItem, villager } from '../ui/parts';
import { type Actor, chooseStep, hugStep, pickStep, stopStep } from '../ui/routine';

/**
 * Habit 3, being kind. Notice who needs help, ask "Can I help?", then help.
 */
export async function kindScene(ctx: Ctx) {
  const players = session.players;
  const duo = players.length === 2;
  ctx.root.append(backdrop('lane'));
  banners(ctx, players);
  homeButton(ctx);

  const vx = duo ? 640 : 900;
  const actors: Actor[] = players.map((p, i) => ({
    p,
    chimp: makeChimp(ctx, p, duo ? (i === 0 ? 170 : 1110) : 250, 745, duo ? 210 : 230, i === 1),
    ux: duo ? (i === 0 ? 320 : 960) : 560,
    human: true,
  }));
  // whose chimp grumbles first swaps each time they play
  const lead = actors[(players[0].plays.kind ?? 0) % actors.length];
  const second = actors.find((a) => a !== lead) ?? lead;

  // ----- 1. the tortoise has dropped her apples -----
  let v = villager(ctx, 'tortoise', vx, 745);
  sfx.sad();
  await ctx.say('k.tort', v);
  // every chimp would rather play, so every child has a Stop and a Hug to do
  actors.forEach((a) => a.chimp.setMood('want'));
  sfx.uhoh();
  await ctx.say('k.chimpno', lead.chimp);

  await stopStep(ctx, actors);
  await hugStep(ctx, actors);
  const home = { left: lead.chimp.el.offsetLeft, top: lead.chimp.el.offsetTop };
  await chooseStep(ctx, lead, [
    {
      id: 'play', pic: 'run', line: 'k.c.play',
      bad: async () => {
        // deliberately dull: no bounce, no sound; playing alone just isn't much fun
        const side = lead.chimp.el.offsetLeft < 640 ? -1 : 1;
        const ball = emoji('ball', 70, 'abs');
        Object.assign(ball.style, { left: `${home.left + (side < 0 ? -40 : 200)}px`, top: '665px', zIndex: '9' });
        ctx.root.append(ball);
        await glide(lead.chimp.el, home.left + side * 60, home.top, 900, 'ease-in-out');
        lead.chimp.setMood('sad');
        await ctx.say('k.play.result');
        await ctx.say('k.play.result2');
        ball.remove();
        await glide(lead.chimp.el, home.left, home.top, 700, 'ease-in-out');
        lead.chimp.setMood('oops');
      },
    },
    { id: 'help', pic: 'heart', line: 'k.c.help' },
  ]);
  actors.forEach((a) => a.chimp.setMood('happy'));
  await ctx.say('k.ask', lead.chimp);
  await ctx.say('k.yes', v);

  const basket = emoji('basket', 130, 'abs');
  const bx = duo ? 640 : 700;
  Object.assign(basket.style, { left: `${bx - 65}px`, top: '640px', zIndex: '9' });
  ctx.root.append(basket);
  const inBasket: HTMLElement[] = [];
  const spots = duo
    ? [[330, 700], [420, 640], [510, 712], [770, 712], [860, 640], [950, 700]]
    : [[400, 700], [480, 640], [560, 712], [620, 630], [1090, 700], [1170, 640]];
  let left = spots.length;
  const apples = spots.map(([x, y], i) => {
    const a = tapItem('apple', 78, x, y, 'apple');
    a.style.zIndex = '10';
    a.style.animationDelay = `${i * 0.08}s`;
    ctx.root.append(a);
    return a;
  });
  const gathered = new Promise<void>((res) => {
    const waiting = new Set(apples);
    apples.forEach((el) => {
      ctx.on(el, async (e) => {
        // the apple nearest the finger is the one that goes in the basket
        const a = waiting.has(el) ? nearestTo(e, [...waiting]) : undefined;
        if (!a) return;
        waiting.delete(a);
        a.classList.remove('nudge');
        a.classList.add('settled');
        sfx.pop();
        await moveTo(a, bx, 690, 420);
        sfx.drop();
        a.remove();
        // the apple stays where it can be seen, so the basket fills up into a little heap
        const n = inBasket.length;
        const kept = emoji('apple', 46, 'abs');
        Object.assign(kept.style, { left: `${bx - 23 + [-30, 0, 30, -15, 15, 0][n % 6]}px`, top: `${666 - [0, 0, 0, 20, 20, 38][n % 6]}px`, zIndex: '10', pointerEvents: 'none' });
        ctx.root.append(kept);
        inBasket.push(kept);
        basket.classList.remove('pop-in');
        if (--left === 0) res();
      });
    });
  });
  await ctx.prompt('k.apples', apples, gathered);
  v.cheer();
  sfx.yay();
  actors.forEach((a) => a.chimp.setMood('joy'));
  hearts(ctx.root, vx, 470, 6);
  await ctx.say('k.thanks1', v);
  basket.remove();
  inBasket.forEach((a) => a.remove());
  await v.leave();
  actors.forEach((a) => a.chimp.setMood('happy'));

  // ----- 2. the hedgehog is all alone -----
  v = villager(ctx, 'hedgehog', vx, 745, 260);
  const hand = (a: Actor) => {
    const c = centreOf(a.chimp.el);
    return { x: c.x + (c.x < vx ? 130 : -130), y: 640 };
  };
  const start = hand(second);
  const ball = tapItem('ball', 96, start.x, start.y, 'ball');
  ball.style.zIndex = '10';
  ctx.root.append(ball);
  await ctx.prompt('k.hedge.see', [ball], ctx.tap(ball));
  sfx.pop();
  await ctx.say('k.hedge.ask', second.chimp);
  v.cheer();
  sfx.chime();
  await ctx.say('k.hedge', v);

  const throws = duo ? 4 : 3;
  let thrower = second;
  for (let t = 0; t < throws; t++) {
    // the instruction is spoken for the first throw only; after that the ball just wiggles
    await ctx.prompt('k.catch', [ball], ctx.tap(ball), undefined, t > 0);
    thrower.chimp.act('jump');
    sfx.whoosh();
    await moveTo(ball, vx, 600, 420, 'ease-out');
    sfx.boing();
    v.el.classList.remove('bob');
    await ctx.wait(250);
    thrower = actors.find((a) => a !== thrower) ?? thrower;
    const to = hand(thrower);
    await moveTo(ball, to.x, to.y, 420, 'ease-in');
    sfx.pop();
  }
  ball.remove();
  actors.forEach((a) => a.chimp.setMood('joy'));
  hearts(ctx.root, vx, 500, 6);
  await ctx.say('k.thanks2', v);
  await v.leave();
  actors.forEach((a) => a.chimp.setMood('happy'));

  // ----- 3. the frog is shy about his painting: kind words -----
  v = villager(ctx, 'frog', vx, 745, 270);
  sfx.sad();
  const words = [
    { id: 'kw.1', pic: 'picture' as const, line: 'kw.1' },
    { id: 'kw.2', pic: 'thumb' as const, line: 'kw.2' },
    { id: 'kw.3', pic: 'cuddle' as const, line: 'kw.3' },
  ];
  if (duo) {
    // both children choose at the same time, each on their own side, so nobody sits and waits
    const picks = await pickStep(ctx, actors, words, 'k.frog.see', 170, false);
    for (let i = 0; i < actors.length; i++) {
      await ctx.say(picks[i], actors[i].chimp);
      await ctx.wait(200);
    }
  } else await chooseStep(ctx, second, words, 'k.frog.see');
  v.cheer();
  sfx.yay();
  hearts(ctx.root, vx, 500, 7);
  await ctx.say('k.thanks3', v);
  await v.leave();

  // ----- 4. playing together: kind words for each other -----
  if (duo) {
    const picks = await pickStep(
      ctx,
      actors,
      [
        { id: 'kd.1', pic: 'ball', line: 'kd.1' },
        { id: 'kd.2', pic: 'thumb', line: 'kd.2' },
        { id: 'kd.3', pic: 'cuddle', line: 'kd.3' },
      ],
      'k.duo.words',
      170,
      false,
    );
    for (let i = 0; i < actors.length; i++) {
      const from = actors[i];
      const to = actors[1 - i];
      const a = centreOf(from.chimp.el);
      const b = centreOf(to.chimp.el);
      const heart = emoji('heart', 90, 'abs');
      Object.assign(heart.style, { left: `${a.x - 45}px`, top: `${a.y - 140}px`, zIndex: '12' });
      ctx.root.append(heart);
      void glide(heart, b.x - 45, b.y - 140, 900, 'ease-in-out');
      await ctx.say(picks[i], from.chimp);
      heart.remove();
      to.chimp.setMood('joy');
      sfx.heart();
      hearts(ctx.root, b.x, b.y - 100, 5);
      await ctx.wait(500);
    }
  }

  actors.forEach((a) => a.chimp.setMood('proud'));
  sparkles(ctx.root, 640, 400, 8);
  await ctx.say('k.feel', lead.chimp);
  await ctx.say('k.done');
  players.forEach((p) => notePlay(p, 'kind'));
  await missionCard(ctx, 'mission.kind', [
    { pic: 'worried', word: 'Look', say: 'ms.kind.1' },
    { pic: 'hand', word: 'Can I help?', say: 'ms.kind.2' },
    { pic: 'heart', word: 'Help', say: 'ms.kind.3' },
  ]);
  go('disco');
}
