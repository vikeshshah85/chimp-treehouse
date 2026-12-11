import { backdrop, emoji, type EmojiName } from '../art/emoji';
import { h, svg } from '../core/dom';
import { glide } from '../core/input';
import { go, type Ctx } from '../core/scene';
import { sfx } from '../core/sfx';
import { notePlay, other, session } from '../core/store';
import { banners, centreOf, hearts, homeButton, makeChimp, missionCard, moveTo, owl, sayCue, tapItem } from '../ui/parts';
import { type Actor, cheerers, chooseStep, forOne, hugStep, stopStep } from '../ui/routine';

const SIZE = 200;
const GROUND = 742;
const HOME = 330; // where the left chimp starts (the right one mirrors it)
const CORNER = 250; // where a sad chimp goes to be by itself
const SKY: [number, number] = [640, 228]; // the opening in the roof
const CARES = ["I'm here.", 'I care.', "I'm your friend."];
/** What happened, as three pictures: the balloon, it flying away, and how that felt. */
const STORY: EmojiName[] = ['balloon', 'wind', 'sad'];

/** The feeling that is stuck inside: a grey scribble of a cloud over the chimp's head. */
const cloudArt = () =>
  svg(`<svg viewBox="0 0 440 210" width="440" height="210" aria-hidden="true">
    <g fill="#8d95a6"><ellipse cx="110" cy="120" rx="96" ry="68"/><ellipse cx="220" cy="92" rx="120" ry="84"/><ellipse cx="336" cy="122" rx="92" ry="66"/><rect x="60" y="120" width="320" height="70" rx="35"/></g>
    <g fill="none" stroke="#6c7486" stroke-width="5" stroke-linecap="round" opacity=".7"><path d="M70 150 q30 -40 60 0 t60 0 t60 0 t60 0 t60 0"/><path d="M110 60 q24 -26 50 0 t50 0 t50 0"/></g>
  </svg>`);

/**
 * Habit 4, talking about your feelings. The chimp's balloon flies away and it hides with the feeling
 * stuck inside. Stop, hug, choose to tell someone: "Can I talk to you?" Picture by picture the story
 * is told and listened to, and the grey cloud gets smaller. Then they tell a grown-up too. The
 * balloon stays gone: telling helps the feeling, it does not fix the problem.
 */
export async function feelScene(ctx: Ctx) {
  const players = session.players;
  const duo = players.length === 2;
  ctx.root.append(backdrop('den'));
  banners(ctx, players);
  homeButton(ctx);

  const leftP = players[0];
  const rightP = duo ? players[1] : other(players[0]);
  const L: Actor = { p: leftP, chimp: makeChimp(ctx, leftP, HOME, GROUND, SIZE), ux: 320, human: true };
  const R: Actor = { p: rightP, chimp: makeChimp(ctx, rightP, 1280 - HOME, GROUND, SIZE, true), ux: duo ? 960 : 320, human: duo };
  const actors = [L, R];
  actors.forEach((a) => (a.chimp.el.style.zIndex = '7'));
  // whose chimp is sad swaps each time they play
  const lead = duo && (leftP.plays.feel ?? 0) % 2 === 1 ? R : L;
  const friend = lead === L ? R : L;
  const side = (a: Actor) => (a === L ? -1 : 1);
  const mx = (x: number, a: Actor) => (a === L ? x : 1280 - x);
  const walk = (a: Actor, cx: number, ms = 700) => glide(a.chimp.el, cx - SIZE / 2, GROUND - a.chimp.el.offsetHeight, ms, 'ease-in-out');

  /* ---------- the balloon gets away ---------- */
  const balloon = emoji('balloon', 110, 'abs bob');
  Object.assign(balloon.style, { left: `${mx(HOME + 120, lead) - 55}px`, top: `${GROUND - 330}px`, zIndex: '8', transition: 'transform 1.2s ease-in, opacity .5s 1s' });
  ctx.root.append(balloon);
  lead.chimp.setMood('joy');
  await ctx.wait(900);
  sfx.whoosh();
  lead.chimp.setMood('oops');
  balloon.classList.remove('bob');
  balloon.style.transform = 'scale(.25)';
  balloon.style.opacity = '0';
  await glide(balloon, SKY[0] - 55, SKY[1] - 55, 1300, 'ease-in');
  balloon.remove();
  sfx.sad();
  await ctx.say('f.lost');

  // it goes off by itself, with the feeling over its head like a cloud
  lead.chimp.setMood('sad');
  await walk(lead, mx(CORNER, lead));
  const cloud = h('div', { class: 'feel-cloud' }, cloudArt());
  lead.chimp.el.append(cloud);
  let size = 1;
  const shrink = (to: number, pale: number) => {
    size = to;
    cloud.style.transform = `scale(${to})`;
    cloud.style.opacity = String(pale);
  };
  await ctx.say('f.hide', lead.chimp);
  // The other child's chimp stays near, and says so. It is an invitation: nothing waits for it.
  const crowd = cheerers(ctx, actors, CARES);
  crowd.start([friend], lead);
  if (friend.human) {
    friend.chimp.el.classList.add('nudge');
    await forOne(ctx, friend, () => ctx.say('f.wait'));
  } else crowd.cheer(friend);

  await stopStep(ctx, [lead]);
  // the hug calms the chimp, but the feeling is still there
  await hugStep(ctx, [lead], 'r.hug', 'sorry');
  await ctx.say('f.feel');

  await chooseStep(ctx, lead, [
    {
      id: 'keep', pic: 'lock', line: 'f.c.keep',
      bad: async () => {
        // deliberately dull: the cloud gets a little bigger, and that is all
        shrink(1.14, 1);
        lead.chimp.setMood('sad');
        await ctx.say('f.keep.result');
        await ctx.say('f.keep.result2');
        shrink(1, 1);
        lead.chimp.setMood('sorry');
      },
    },
    { id: 'tell', pic: 'speech', line: 'f.c.tell' },
  ]);

  // the child hears the words first, then has time to say them
  await ctx.say('f.ask', lead.chimp);
  await forOne(ctx, lead, async () => {
    const done = sayCue(ctx, lead.p, lead.chimp.el, 'Can I talk to you?');
    await ctx.say('f.say');
    await ctx.wait(3000);
    done();
  });
  crowd.stop();
  friend.chimp.el.classList.remove('nudge');
  // wide awake and kind: a listening face, not a sleepy one
  friend.chimp.setMood('happy');
  await walk(friend, mx(520, friend));
  await ctx.say('f.yes', friend.chimp);

  /* ---------- telling and listening, one picture at a time ---------- */
  const cx = mx(CORNER, lead);
  const cloudY = GROUND - lead.chimp.el.offsetHeight - 118;
  const waiting = STORY.map((pic, i) => {
    const el = tapItem(pic, 84, cx + (i - 1) * 132, cloudY, `tell-${i}`);
    el.style.zIndex = '10';
    el.style.animationDelay = `${i * 0.1}s`;
    ctx.root.append(el);
    return el;
  });
  const heard: HTMLElement[] = [];
  for (let i = 0; i < STORY.length; i++) {
    // the teller picks any picture that has not been told yet
    const left = waiting.filter((el) => !el.classList.contains('settled'));
    const pic = await forOne(ctx, lead, () => ctx.prompt('f.tell', left, Promise.race(left.map((el) => ctx.tap(el).then(() => el))), undefined, i > 0));
    left.forEach((el) => el.classList.remove('nudge'));
    pic.classList.remove('pop-in');
    pic.classList.add('settled', 'told');
    sfx.pop();
    lead.chimp.act('nod', 400);
    // It floats across in a speech bubble to the one who is listening. The listener's job is a tap
    // that says "I am listening"; a tap while the picture is still on its way counts too.
    const listening = friend.human ? ctx.tap(pic) : null;
    await moveTo(pic, mx(250 + i * 136, friend), 300, 800, 'ease-in-out');
    pic.classList.remove('settled');
    if (listening) await forOne(ctx, friend, () => ctx.prompt('f.hear', [pic], listening, undefined, i > 0));
    else await ctx.wait(150);
    pic.classList.remove('nudge');
    pic.classList.add('settled', 'heard');
    friend.chimp.act('nod', 500);
    sfx.chime();
    // and now there is something to listen to: the chimp says that part in words
    await ctx.say(`f.t.${STORY[waiting.indexOf(pic)]}`, lead.chimp);
    heard.push(pic);
    // with each thing told and heard, the cloud gets smaller and paler; it never quite goes
    shrink([0.8, 0.62, 0.48][i], [0.9, 0.78, 0.66][i]);
    await ctx.wait(350);
  }
  lead.chimp.setMood('sorry');
  await ctx.say('f.understand', friend.chimp);
  // the friend comes over; a hug is there if it is wanted
  await walk(friend, mx(CORNER + 190, lead));
  sfx.heart();
  const mid = centreOf(lead.chimp.el);
  hearts(ctx.root, mid.x - side(lead) * 95, mid.y - 90, 4);
  lead.chimp.setMood('calm');

  /* ---------- and a grown-up who loves you ---------- */
  await ctx.say('f.nana', friend.chimp);
  const nana = owl(ctx, mx(760, lead), GROUND + 6, 210);
  Object.assign(nana.el.style, { zIndex: '8', pointerEvents: 'auto' });
  nana.el.classList.add('tappable');
  nana.el.dataset.test = 'owl';
  await ctx.prompt('f.owl.tap', [nana.el], ctx.tap(nana.el));
  nana.el.classList.remove('nudge');
  sfx.pop();
  // the story goes to her too
  const at = centreOf(nana.el);
  await Promise.all(heard.map((pic, i) => moveTo(pic, at.x + (i - 1) * 70, at.y - 150, 600 + i * 120, 'ease-in-out')));
  heard.forEach((pic) => pic.classList.add('fade-out'));
  setTimeout(() => heard.forEach((pic) => pic.remove()), 450);
  await ctx.say('f.owl', nana);
  await walk(lead, mx(760 - 150, lead), 800);
  sfx.heart();
  hearts(ctx.root, at.x - side(lead) * -70, at.y - 110, 6);
  shrink(0.36, 0.5);
  // a small, calm face: better, but it still misses the balloon
  lead.chimp.setMood('calm');
  await ctx.wait(700);
  // the balloon is still gone, and the cloud is small, not gone
  await ctx.say('f.better', lead.chimp);
  await ctx.say('f.done');
  void size;
  players.forEach((p) => notePlay(p, 'feel'));
  await missionCard(ctx, 'mission.feel', [
    { pic: 'hand', word: 'Stop', say: 'ms.stop' },
    { pic: 'speech', word: 'Tell', say: 'ms.feel.2' },
    { pic: 'ear', word: 'Listen', say: 'ms.feel.3' },
  ]);
  go('disco');
}
