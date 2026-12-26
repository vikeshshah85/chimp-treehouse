import { backdrop } from '../art/emoji';
import { Creature, DOT, ZIG } from '../chars/creature';
import { h } from '../core/dom';
import { startMusic, stopMusic } from '../core/music';
import { go, type Ctx, type Spoken } from '../core/scene';
import { sfx } from '../core/sfx';
import { persist, save, session, tale, timeLeft } from '../core/store';
import { FAST } from '../core/voice';
import { STORIES } from '../stories';
import { birds, crab, fish, weather, type Weather } from '../ui/nature';
import { homeButton, makeChimp, stand } from '../ui/parts';
import { boat, Buggy } from '../ui/vehicles';
import { parcel } from './snow';
import { hutOnBeach } from '../show/hut';

const SKIES: Weather[] = ['sun', 'breeze', 'rain'];

/**
 * The island. The boat brings the children here from the treehouse. Zig and Dot live here, and they
 * remember how their last adventure ended. Each story has a place to tap, and so has the Snow Party.
 * Like the party, a trip to the island is an extra: it does not use up a turn with the hat.
 */
export async function islandScene(ctx: Ctx) {
  if (!session.active) return go('start');
  if (timeLeft() <= 0) return go('ending');
  const players = session.players;
  const visit = save.sailed ?? 0;
  save.sailed = visit + 1;
  persist();
  ctx.root.append(backdrop('island'));
  fish(ctx);
  weather(ctx, SKIES[visit % SKIES.length]);
  birds(ctx);
  crab(ctx, 640, [150, 330]);
  homeButton(ctx);
  if (save.settings.music && !FAST) startMusic('island');
  ctx.onEnd(stopMusic);

  // Zig and Dot, with their buggy just as the children left it
  const last = tale(players, 'buggy');
  const buggy = new Buggy(640, 640);
  buggy.el.style.scale = '.8';
  buggy.twoSeats(last?.end === 'seat');
  ctx.root.append(buggy.el);
  const friends = [ZIG, DOT].map((k, i) => {
    const c = new Creature(k, 150);
    stand(c.el, i ? 815 : 465, 640);
    c.flip(i === 1);
    c.el.style.zIndex = '4';
    ctx.root.append(c.el);
    ctx.onEnd(() => c.destroy());
    ctx.on(c.el, () => { sfx.giggle(); c.act(i ? 'spin' : 'jump', 700); });
    return c;
  });
  players.map((p, i) => makeChimp(ctx, p, players.length === 1 ? 640 : [560, 720][i], 778, 128, i === 1))
    .forEach((c, i) => ctx.on(c.el, () => { sfx.boing(); c.act(i ? 'spin' : 'jump', 700); }));

  let leaving=false;
  hutOnBeach(ctx,()=>{if(!leaving)go('hut');});
  const spots = [
    ...STORIES.map((s) => ({ test: `tale-${s.id}`, line: s.line, label: s.label, pic: s.pic(), to: `tale:${s.id}` })),
    ...(save.settings.snow ? [{ test: 'place-snow', line: 'hub.snow', label: 'Party', pic: parcel('#5b8def', '#ffd45e', 104), to: 'snow' }] : []),
  ];
  const gap = 211;
  const buttons = spots.map((s, i) => {
    const b = h('button', { class: 'place tappable pop-in', 'data-test': s.test }, h('div', { class: 'pic' }, s.pic), h('div', { class: 'label' }, s.label));
    Object.assign(b.style, { left: `${640 - 88 + (i - (spots.length - 1) / 2) * gap}px`, top: '160px' });
    ctx.root.append(b);
    return b;
  });
  const back = h('button', { class: 'party tappable pop-in', 'data-test': 'boat-home' }, boat(170), h('div', { class: 'label' }, 'Home'));
  Object.assign(back.style, { left: '1062px', top: '548px' });
  ctx.root.append(back);

  // the time for today can run out here as well
  const timer = window.setInterval(() => { if (timeLeft() <= 0) go('ending'); }, 1000);
  ctx.onEnd(() => clearInterval(timer));

  let ready = false;
  const choice = new Promise<number>((res) => [...buttons, back].forEach((b, i) => ctx.on(b, () => ready && res(i))));
  await ctx.wait(1200);
  ready = true;

  // a tap on a place cuts the greeting short
  const greet = async () => {
    // Recall the most recent shared adventure. The buggy still shows its own ending.
    const memory = STORIES.flatMap(s => {
      const first = s.id === 'buggy' ? last : players[0]?.tales?.[s.id];
      if (!first || !Number.isFinite(first.t) || !Object.hasOwnProperty.call(s.remember, first.end)) return [];
      if (s.id !== 'buggy' && !players.every(p => p.tales?.[s.id]?.end === first.end)) return [];
      const seen = tale(players, s.id);
      return seen ? [{ when: seen.t, line: s.remember[seen.end] }] : [];
    }).sort((a,b) => b.when-a.when)[0]?.line;
    friends.forEach((c) => c.setMood('joy'));
    if (memory) {
      await ctx.say('i.back', friends[0]);
      await ctx.say(memory.line, friends[memory.by]);
    } else if (visit) await ctx.say('i.back', friends[0]);
    else {
      await ctx.say('i.zig', friends[0]);
      await ctx.say('i.dot', friends[1]);
    }
    friends.forEach((c) => c.setMood('happy'));
  };
  const greeting = greet();
  greeting.catch(() => {});
  await Promise.race([greeting, choice]);
  const items: Spoken[] = [...spots.map((s, i) => ({ line: s.line, targets: [buttons[i]] })), { line: 'i.home', targets: [back] }];
  const i = await ctx.promptEach('i.where', items, choice);
  leaving=true;
  clearInterval(timer);
  sfx.pop();
  [...buttons, back].forEach((b, k) => k !== i && b.classList.add('fade-out'));
  await ctx.say(items[i].line);
  go(i < spots.length ? spots[i].to : 'hub');
}
