import { backdrop, emoji } from '../art/emoji';
import { h, rand } from '../core/dom';
import { draggable, glide } from '../core/input';
import { go, type Ctx } from '../core/scene';
import { sfx } from '../core/sfx';
import { notePlay, other, session } from '../core/store';
import { banners, centreOf, hearts, homeButton, makeChimp, missionCard } from '../ui/parts';
import { type Actor, chooseStep, hugStep, stopStep } from '../ui/routine';

const COLOURS = ['#ff6b5e', '#ffb92e', '#58c96b', '#3fb8af', '#9b6bf2', '#ff8cc0'];
const LOOSE: [number, number][] = [[378, 690], [484, 690], [430, 628], [706, 690], [812, 690], [760, 628]];
const slot = (i: number): [number, number] => [592, 730 - 62 * (i + 1)];

/**
 * Habit 2, saying sorry. A chimp gets over-excited and knocks the tower down.
 * Stop, hug, choose; send a sorry; put it right together.
 */
export async function sorryScene(ctx: Ctx) {
  const players = session.players;
  const duo = players.length === 2;
  ctx.root.append(backdrop('hill'));
  banners(ctx, players);
  homeButton(ctx);

  const leftP = players[0];
  const rightP = duo ? players[1] : other(players[0]);
  const L: Actor = { p: leftP, chimp: makeChimp(ctx, leftP, 230), ux: duo ? 320 : 640, human: true };
  const R: Actor = { p: rightP, chimp: makeChimp(ctx, rightP, 1050, 745, 230, true), ux: duo ? 960 : 640, human: duo };

  // ----- blocks -----
  const blocks = COLOURS.map((col, i) => {
    const b = h('div', { class: 'block loose tappable pop-in', 'data-test': 'block' });
    b.style.background = col;
    b.style.left = `${LOOSE[i][0]}px`;
    b.style.top = `${LOOSE[i][1]}px`;
    ctx.root.append(b);
    return { el: b, placed: false };
  });
  let building = false;
  let placedCount = 0;
  let onAllPlaced: (() => void) | null = null;

  const placeBlock = async (b: (typeof blocks)[number]) => {
    if (b.placed) return;
    b.placed = true;
    const i = placedCount++;
    b.el.classList.remove('loose', 'nudge');
    b.el.classList.add('settled');
    b.el.style.transform = 'rotate(0deg)';
    b.el.style.zIndex = String(6 + i);
    sfx.pop();
    const [x, y] = slot(i);
    await glide(b.el, x, y, 380);
    sfx.place();
    if (placedCount === blocks.length) onAllPlaced?.();
  };
  blocks.forEach((b) =>
    ctx.on(b.el, () => {
      if (!building || b.placed) return;
      void placeBlock(b);
      if (!duo) {
        // the friend chimp joins in, one block for each of yours
        const next = blocks.find((o) => !o.placed);
        if (next) setTimeout(() => ctx.alive && building && (R.chimp.act('nod'), void placeBlock(next)), 550);
      }
    }),
  );
  const build = async (line: string) => {
    building = true;
    const done = new Promise<void>((res) => (onAllPlaced = res));
    await ctx.prompt(line, blocks.map((b) => b.el), done);
    building = false;
    await ctx.wait(450);
  };
  const scatter = () => {
    placedCount = 0;
    blocks.forEach((b) => {
      b.placed = false;
      b.el.classList.add('loose');
      b.el.classList.remove('settled');
      b.el.style.zIndex = '';
      b.el.style.transform = `rotate(${rand(-50, 50)}deg)`;
      void glide(b.el, rand(390, 800), rand(660, 705), 450, 'cubic-bezier(.2,.9,.4,1)');
    });
  };

  const sendHeart = (from: Actor, to: Actor) =>
    new Promise<HTMLElement>((res) => {
      const a = centreOf(from.chimp.el);
      const b = centreOf(to.chimp.el);
      const dir = Math.sign(b.x - a.x);
      const sx = a.x + dir * 150;
      const sy = a.y - 40;
      const heart = h('div', { class: 'heart-token tappable pop-in', 'data-test': 'heart' }, emoji('heart', 120));
      heart.style.left = `${sx - 60}px`;
      heart.style.top = `${sy - 60}px`;
      const trail = h('div', { class: 'trail' });
      const tx0 = Math.min(sx, b.x) + 70;
      trail.style.left = `${tx0}px`;
      trail.style.width = `${Math.abs(b.x - sx) - 140}px`;
      trail.style.top = `${sy - 6}px`;
      ctx.root.append(trail, heart);
      let sent = false;
      const fly = async () => {
        if (sent) return;
        sent = true;
        off();
        trail.remove();
        sfx.whoosh();
        await glide(heart, b.x - dir * 120 - 60, sy - 60, 500);
        res(heart);
      };
      const off = draggable(ctx, heart, {
        onEnd: (x, _y, moved) => {
          const gone = Math.abs(x - sx) / Math.abs(b.x - sx);
          if (!moved || gone > 0.5) void fly(); // a tap, or dragged most of the way: send it
          else void glide(heart, sx - 60, sy - 60, 300);
        },
      });
      heart.classList.add('nudge');
    });

  const round = async (A: Actor, B: Actor) => {
    const home = { left: A.chimp.el.offsetLeft, top: A.chimp.el.offsetTop };
    A.chimp.setMood('excited');
    await ctx.say('s.mine', A.chimp);
    sfx.whoosh();
    await glide(A.chimp.el, A === L ? 400 : 650, home.top, 240, 'ease-in');
    sfx.crash();
    scatter();
    A.chimp.setMood('oops');
    B.chimp.setMood('sad');
    await glide(A.chimp.el, home.left, home.top, 400);
    sfx.sad();
    await ctx.say('s.crash');
    await ctx.say('s.friendsad', B.chimp);
    A.chimp.setMood('angry');
    await ctx.say('s.notme', A.chimp);
    await ctx.say('s.fast');

    await stopStep(ctx, [A]);
    // the child whose chimp is sad gives it a cuddle at the same time
    await hugStep(ctx, B.human ? [A, B] : [A]);
    B.chimp.setMood('sad');

    await chooseStep(ctx, A, [
      {
        id: 'hide', pic: 'hide', line: 's.c.hide',
        bad: async () => {
          A.chimp.setMood('scared');
          sfx.whoosh();
          await glide(A.chimp.el, A === L ? -150 : 1200, home.top, 500);
          await ctx.say('s.hide.result');
          await glide(A.chimp.el, home.left, home.top, 500);
          A.chimp.setMood('oops');
        },
      },
      { id: 'sorry', pic: 'heart', line: 's.c.sorry' },
    ]);

    A.chimp.setMood('sorry');
    await ctx.say('s.say');
    await ctx.wait(1300); // time for the child to say it out loud
    await ctx.say('s.sorry', A.chimp);

    const heart = await ctx.prompt('s.send', [], sendHeart(A, B));
    if (B.human) await ctx.prompt('s.accept.ask', [heart], ctx.tap(heart));
    else await ctx.wait(500);
    heart.remove();
    sfx.heart();
    const bc = centreOf(B.chimp.el);
    hearts(ctx.root, bc.x, bc.y - 90, 7);
    B.chimp.setMood('happy');
    await ctx.say('s.accept', B.chimp);
    A.chimp.setMood('happy');

    await build('s.right');
    A.chimp.setMood('joy');
    B.chimp.setMood('joy');
    sfx.yay();
    await ctx.say('s.better', A.chimp);
    A.chimp.setMood('happy');
    B.chimp.setMood('happy');
  };

  // ----- the story -----
  await build('s.intro');
  L.chimp.setMood('joy');
  R.chimp.setMood('joy');
  await ctx.say('s.tall', R.chimp);
  // take turns between sessions so each child's chimp gets a go at being the one who knocks it over
  const first = duo && (leftP.plays.sorry ?? 0) % 2 === 1 ? R : L;
  const second = first === L ? R : L;
  await round(first, second);
  if (duo) {
    await ctx.say('s.swap');
    await round(second, first);
  }
  await ctx.say('s.done');
  players.forEach((p) => notePlay(p, 'sorry'));
  await missionCard(ctx, 'mission.sorry', [
    { pic: 'hand', word: 'Stop' },
    { pic: 'heart', word: 'Sorry' },
    { pic: 'bricks', word: 'Put it right' },
  ]);
  go('disco');
}
