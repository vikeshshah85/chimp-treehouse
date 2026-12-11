import { backdrop, emoji } from '../art/emoji';
import { happyFor } from '../content/happy';
import { openMirror } from '../core/camera';
import { h } from '../core/dom';
import { glide } from '../core/input';
import { go, type Ctx } from '../core/scene';
import { sfx } from '../core/sfx';
import { notePlay, other, save, session } from '../core/store';
import { FAST } from '../core/voice';
import { banners, centreOf, hearts, homeButton, makeChimp, missionCard, moveTo, sayCue, sparkles } from '../ui/parts';
import { type Actor, cheerers, chooseStep, forOne, hugStep, stopStep } from '../ui/routine';

const SIZE = 200;
const GROUND = 742;
const BED = 140; // the middle of the left bed (the right one mirrors it)
const BED_Y = 474; // where a chimp sitting up in bed has its feet
const BEDSIDE = 300; // and where it stands when it gets up
const WINDOW = 500; // where the left chimp stands when it is up and at the window
const HELLOS = ['Morning!', 'Hello!', 'Come and see!'];
/** Where the five thought bubbles float, for a grumpy chimp on the left (mirrored for the right). */
const SPOTS: [number, number][] = [[150, 250], [330, 380], [505, 235], [790, 370], [1010, 245]];

/** The helpful card's picture: a thought bubble with something nice in it (an empty bubble says nothing). */
function happyThought() {
  const el = h('div', { class: 'happy-thought' }, emoji('thought', 130), emoji('happy', 52));
  return el;
}

/**
 * Habit 1, smiling. The chimp wakes up grumpy and will not get up. Stop, hug, choose to think of
 * something happy: pop thought bubbles of things it likes, and the smile comes by itself. Then the
 * children smile for real. The chimp is never told to smile, and this is for grumpy, never for sad.
 */
export async function smileScene(ctx: Ctx) {
  const players = session.players;
  const duo = players.length === 2;
  ctx.root.append(backdrop('bedroom'));
  // the morning is grey until the smile comes: only the room is dimmed, never the things to tap
  const grey = h('div', { class: 'abs morning-grey' });
  ctx.root.append(grey);
  banners(ctx, players);
  homeButton(ctx);

  const leftP = players[0];
  const rightP = duo ? players[1] : other(players[0]);
  // whose chimp is grumpy swaps each time they play
  const leadLeft = !(duo && (leftP.plays.smile ?? 0) % 2 === 1);
  // the grumpy one is still sitting up in bed; the other is already up, by its own bed
  const L: Actor = { p: leftP, chimp: makeChimp(ctx, leftP, leadLeft ? BED : BEDSIDE, leadLeft ? BED_Y : GROUND, SIZE), ux: 320, human: true };
  const R: Actor = { p: rightP, chimp: makeChimp(ctx, rightP, 1280 - (leadLeft ? BEDSIDE : BED), leadLeft ? GROUND : BED_Y, SIZE, true), ux: duo ? 960 : 320, human: duo };
  const actors = [L, R];
  actors.forEach((a) => (a.chimp.el.style.zIndex = '7'));
  const lead = leadLeft ? L : R;
  const friend = lead === L ? R : L;
  const mx = (x: number, a: Actor) => (a === L ? x : 1280 - x);
  const walk = (a: Actor, cx: number, ms = 700) => glide(a.chimp.el, cx - SIZE / 2, GROUND - a.chimp.el.offsetHeight, ms, 'ease-in-out');
  const pictures = await happyFor(lead.p);
  ctx.onEnd(pictures.done);
  ctx.check();

  /* ---------- a grumpy morning ---------- */
  // the friend is already up and at the window; the grumpy one has the quilt pulled up to its chin
  const quilt = h('div', { class: 'quilt' });
  lead.chimp.el.append(quilt);
  lead.chimp.setMood('grumpy');
  friend.chimp.setMood('joy');
  void walk(friend, mx(WINDOW, friend), 900);
  sfx.chime();
  await ctx.say('m.wake');
  friend.chimp.setMood('happy');
  await ctx.say('m.grumpy', lead.chimp);
  // The other child's chimp waves good morning for as long as the choice takes.
  const crowd = cheerers(ctx, actors, HELLOS);
  crowd.start([friend], lead);
  if (friend.human) {
    friend.chimp.el.classList.add('nudge');
    await forOne(ctx, friend, () => ctx.say('sh.cheer'));
  } else crowd.cheer(friend);

  await stopStep(ctx, [lead]);
  await hugStep(ctx, [lead]);
  if (!friend.human) crowd.cheer(friend);
  await ctx.say('m.feel');

  await chooseStep(ctx, lead, [
    {
      id: 'stay', pic: 'cross', line: 'm.c.stay',
      bad: async () => {
        // deliberately dull: the quilt goes over its head, and the morning stays grey
        quilt.classList.add('over');
        lead.chimp.setMood('grumpy');
        await ctx.say('m.stay.result');
        await ctx.say('m.stay.result2');
        quilt.classList.remove('over');
        lead.chimp.setMood('oops');
      },
    },
    { id: 'think', pic: happyThought(), line: 'm.c.think' },
  // the cards sit on the floor, clear of the chimp in its bed
  ], 'r.choose', 478);
  crowd.stop();
  friend.chimp.el.classList.remove('nudge');

  /* ---------- happy thoughts: the smile comes by itself ---------- */
  quilt.classList.add('down');
  lead.chimp.setMood('calm');
  // out of bed it comes
  lead.chimp.act('jump', 500);
  await walk(lead, mx(BEDSIDE, lead), 600);
  await ctx.say('m.think', lead.chimp);
  const head = centreOf(lead.chimp.el);
  const bubbles = pictures.urls.map((url, i) => {
    const b = h('div', { class: 'abs tappable pop-in thought', 'data-test': `thought-${i}` }, h('img', { src: url, alt: '', draggable: 'false' }));
    Object.assign(b.style, { left: `${head.x - 78}px`, top: `${head.y - 180}px`, animationDelay: `${i * 0.12}s` });
    ctx.root.append(b);
    return b;
  });
  sfx.pop();
  await Promise.all(bubbles.map((b, i) => moveTo(b, mx(SPOTS[i][0], lead), SPOTS[i][1], 700 + i * 120, 'ease-out')));
  bubbles.forEach((b) => b.classList.add('bob'));
  let popped = 0;
  const MOODS = ['calm', 'happy', 'happy', 'joy', 'joy'] as const;
  const all = new Promise<void>((res) => {
    bubbles.forEach((b) =>
      ctx.on(b, () => {
        if (b.classList.contains('settled')) return;
        ctx.poke();
        b.classList.remove('nudge', 'bob', 'pop-in');
        b.classList.add('settled', 'popped');
        const c = centreOf(b);
        sfx.pop();
        sfx.sparkle();
        sparkles(ctx.root, c.x, c.y, 4);
        setTimeout(() => b.remove(), 700);
        // with each happy thought the mouth turns up a little more, and the morning gets brighter
        lead.chimp.setMood(MOODS[Math.min(popped, 4)]);
        popped++;
        grey.style.opacity = String(0.5 * (1 - popped / bubbles.length));
        if (popped === bubbles.length) res();
      }),
    );
  });
  await ctx.prompt('m.pop', bubbles, all);
  quilt.remove();
  sfx.yay();
  lead.chimp.setMood('joy');
  await walk(lead, mx(WINDOW - 190, lead), 600);
  await ctx.say('m.more', lead.chimp);

  /* ---------- the children's own smiles ---------- */
  // With the mirror switched on by a grown-up, the children see their own faces. Nothing is kept.
  const mirror = save.settings.mirror ? await openMirror() : null;
  ctx.check();
  let frame: HTMLElement | null = null;
  if (mirror) {
    frame = h('div', { class: 'abs smile-mirror pop-in', 'data-test': 'mirror' }, mirror.el);
    ctx.root.append(frame);
    ctx.onEnd(mirror.close);
  }
  const cues = actors.filter((a) => a.human).map((a) => sayCue(ctx, a.p, a.chimp.el, 'Smile!'));
  await ctx.say('m.you');
  await ctx.wait(FAST ? 60 : 3800, true);
  cues.forEach((done) => done());
  mirror?.close();
  frame?.remove();
  hearts(ctx.root, 640, 380, 6);
  friend.chimp.setMood('joy');
  await ctx.say('m.back', friend.chimp);
  lead.chimp.setMood('proud');
  await ctx.say('m.better', lead.chimp);
  await ctx.say('m.done');
  players.forEach((p) => notePlay(p, 'smile'));
  await missionCard(ctx, 'mission.smile', [
    { pic: 'hand', word: 'Stop', say: 'ms.stop' },
    { pic: 'thought', word: 'Happy thought', say: 'ms.smile.2' },
    { pic: 'happy', word: 'Smile', say: 'ms.smile.3' },
  ]);
  go('disco');
}
