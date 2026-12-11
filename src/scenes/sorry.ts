import { backdrop, emoji } from '../art/emoji';
import { h, rand } from '../core/dom';
import { glide, type Hug } from '../core/input';
import { go, type Ctx } from '../core/scene';
import { sfx } from '../core/sfx';
import { notePlay, other, session } from '../core/store';
import { banners, centreOf, hearts, homeButton, makeChimp, missionCard, nearestTo, sayCue } from '../ui/parts';
import { type Actor, chooseStep, forOne, hugOne, hugStep, stopStep } from '../ui/routine';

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
  // The touch areas round loose blocks are generous and overlap, so the block that moves is the
  // one nearest the finger, not whichever area happened to be on top.
  const nearest = (e: PointerEvent) => {
    const el = nearestTo(e, blocks.filter((o) => !o.placed).map((o) => o.el));
    return blocks.find((o) => o.el === el);
  };
  blocks.forEach((b) =>
    ctx.on(b.el, (e) => {
      if (!building || b.placed) return;
      void placeBlock(nearest(e) ?? b);
      if (!duo) {
        // the friend chimp joins in, one block for each of yours, taking the one nearest itself
        setTimeout(() => {
          if (!ctx.alive || !building) return;
          const mine = blocks.filter((o) => !o.placed).sort((a, c) => c.el.offsetLeft - a.el.offsetLeft)[0];
          if (!mine) return;
          R.chimp.act('nod');
          void placeBlock(mine);
        }, 550);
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
    // three blocks land on each child's side, so both have some to put back
    const spots = [...LOOSE].sort(() => Math.random() - 0.5);
    blocks.forEach((b, i) => {
      b.placed = false;
      b.el.classList.add('loose');
      b.el.classList.remove('settled');
      b.el.style.zIndex = '';
      b.el.style.transform = `rotate(${rand(-28, 28)}deg)`;
      void glide(b.el, spots[i][0] + rand(-10, 10), spots[i][1] + rand(-6, 6), 450, 'cubic-bezier(.2,.9,.4,1)');
    });
  };

  const sendHeart = (from: Actor, to: Actor, targets: HTMLElement[]) =>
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
      // Sending is the only thing to do with the heart, so any touch sends it.
      void ctx
        .tap(heart)
        .then(async () => {
          heart.classList.remove('nudge');
          trail.remove();
          sfx.pop();
          await glide(heart, b.x - dir * 120 - 60, sy - 60, 600, 'ease-in-out');
          res(heart);
        })
        .catch(() => {});
      targets.push(heart);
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
    // The child whose chimp is sad can hug it straight away, while the other child does Stop.
    // It is an invitation: nothing waits for it, and nobody is nagged.
    let comfort: Hug | null = null;
    let comforted = false;
    const offerComfort = () => {
      comforted = false;
      B.chimp.el.classList.remove('settled');
      B.chimp.setMood('sad');
      comfort = hugOne(ctx, B, 'sorry'); // a calmer face afterwards: soothed, still a little sad
      comfort.done.then((hugged) => (comforted = hugged), () => {});
      B.chimp.el.classList.add('nudge');
    };
    if (B.human) {
      offerComfort();
      await forOne(ctx, B, () => ctx.say('s.comfort'));
    }
    A.chimp.setMood('angry');
    await ctx.say('s.notme', A.chimp);
    await ctx.say('s.fast');

    await stopStep(ctx, [A]);
    await hugStep(ctx, [A]);

    await chooseStep(ctx, A, [
      {
        id: 'hide', pic: 'hide', line: 's.c.hide',
        bad: async () => {
          // deliberately dull: the chimp's idea must be less fun to watch than saying sorry
          // the friend is still sad, so the other child's hug is on offer again while this plays out
          if (B.human && comforted) offerComfort();
          A.chimp.setMood('scared');
          A.chimp.el.style.transition = 'transform .7s';
          A.chimp.el.style.transform = 'scale(.84)';
          await ctx.say('s.hide.result');
          await ctx.say('s.hide.result2');
          A.chimp.el.style.transform = '';
          await ctx.wait(500);
          A.chimp.el.style.transition = '';
          A.chimp.setMood('oops');
        },
      },
      { id: 'sorry', pic: 'heart', line: 's.c.sorry' },
    ]);

    // the child hears the words first, then has time to say them
    A.chimp.setMood('sorry');
    await ctx.say('s.sorry', A.chimp);
    await forOne(ctx, A, async () => {
      const done = sayCue(ctx, A.p, A.chimp.el, 'Sorry!');
      await ctx.say('s.say');
      await ctx.wait(3000);
      done();
    });

    const sendTargets: HTMLElement[] = [];
    const heart = await forOne(ctx, A, () => ctx.prompt('s.send', sendTargets, sendHeart(A, B, sendTargets)));
    (comfort as Hug | null)?.cancel();
    B.chimp.el.classList.remove('nudge', 'settled');
    const bc = centreOf(B.chimp.el);
    if (B.human) {
      // The hurt child is never made to forgive: one line, a few seconds, then on we go.
      ctx.tell('s.accept.ask');
      const tapped = await forOne(ctx, B, () => Promise.race([ctx.tap(heart).then(() => true), ctx.wait(6000).then(() => false)]));
      if (tapped) {
        sfx.heart();
        hearts(ctx.root, bc.x, bc.y - 90, 3);
      }
    } else await ctx.wait(600);
    heart.remove();
    B.chimp.setMood('sorry');
    await ctx.say('s.accept', B.chimp);
    await ctx.say('s.again', B.chimp);
    A.chimp.setMood('happy');

    // feeling happy again comes after putting it right, not before
    await build('s.right');
    sfx.yay();
    hearts(ctx.root, bc.x, bc.y - 90, 7);
    A.chimp.setMood('joy');
    B.chimp.setMood('joy');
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
    { pic: 'hand', word: 'Stop', say: 'ms.stop' },
    { pic: 'heart', word: 'Sorry', say: 'ms.sorry.2' },
    { pic: 'bricks', word: 'Put it right', say: 'ms.sorry.3' },
  ]);
  go('disco');
}
