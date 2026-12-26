import { backdrop, emoji } from '../art/emoji';
import { h, svg } from '../core/dom';
import { glide, type Hug } from '../core/input';
import { Cancel, go, type Ctx } from '../core/scene';
import { sfx } from '../core/sfx';
import { endings, notePlay, other, session } from '../core/store';
import { toEnding } from '../recall/memory';
import { FAST } from '../core/voice';
import { banners, centreOf, hearts, homeButton, makeChimp, missionCard, moveTo, owl, sayCue, sparkles, stand, tapItem, villager } from '../ui/parts';
import { type Actor, cheerers, chooseStep, forOne, hugOne, hugStep, stopStep } from '../ui/routine';

/* ---------- the loop of track ---------- */
const CX = 640;
const CY = 500;
const RX = 330;
const RY = 95;
const STEPS = 720;
/** Distance along the track at each step, so the train moves at an even pace all the way round. */
const ALONG: number[] = [0];
for (let i = 1; i <= STEPS; i++) {
  const a = ((i - 1) / STEPS) * Math.PI * 2;
  const b = (i / STEPS) * Math.PI * 2;
  ALONG.push(ALONG[i - 1] + Math.hypot(RX * (Math.sin(b) - Math.sin(a)), RY * (Math.cos(b) - Math.cos(a))));
}
const LOOP = ALONG[STEPS];
const QUARTER = LOOP / 4;

/** Where the track is, `dist` pixels on from the station. The station is at the front, in the middle. */
function pointAt(dist: number) {
  const d = ((dist % LOOP) + LOOP) % LOOP;
  let lo = 0;
  let hi = STEPS;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (ALONG[mid] <= d) lo = mid;
    else hi = mid;
  }
  const th = ((lo + (d - ALONG[lo]) / (ALONG[hi] - ALONG[lo])) / STEPS) * Math.PI * 2;
  return { x: CX + RX * Math.sin(th), y: CY + RY * Math.cos(th), near: (Math.cos(th) + 1) / 2, right: Math.cos(th) >= 0 };
}

const wheel = (x: number) => `<circle cx="${x}" cy="124" r="19" fill="#2b2b3a"/><circle cx="${x}" cy="124" r="8" fill="#ffc94a"/>`;
/** A little engine with one open seat. It has no face: it is a toy train, not a character. */
const ENGINE = {
  w: 200,
  seatX: 58,
  back: `<rect x="14" y="34" width="16" height="70" rx="7" fill="#b3342c"/>`,
  front: `<rect x="0" y="104" width="16" height="8" rx="4" fill="#5b6470"/>
    <rect x="96" y="52" width="88" height="54" rx="24" fill="#3fb8af"/>
    <rect x="136" y="52" width="10" height="54" fill="#ffc94a"/>
    <path d="M104 55 a14 14 0 0 1 28 0 z" fill="#ffc94a"/>
    <rect x="158" y="24" width="22" height="32" rx="4" fill="#2b2b3a"/><rect x="153" y="18" width="32" height="12" rx="6" fill="#2b2b3a"/>
    <rect x="10" y="76" width="98" height="34" rx="10" fill="#e8483f"/>
    <rect x="8" y="100" width="184" height="20" rx="9" fill="#c93a32"/>
    <rect x="188" y="98" width="10" height="18" rx="4" fill="#5b6470"/>
    ${wheel(42)}${wheel(98)}${wheel(154)}`,
};
const wagon = (colour: string, dark: string) => ({
  w: 150,
  seatX: 75,
  back: `<rect x="10" y="46" width="13" height="58" rx="6" fill="${dark}"/><rect x="127" y="46" width="13" height="58" rx="6" fill="${dark}"/>`,
  front: `<rect x="-6" y="104" width="162" height="8" rx="4" fill="#5b6470"/>
    <rect x="8" y="76" width="134" height="34" rx="10" fill="${colour}"/>
    <rect x="6" y="100" width="138" height="20" rx="9" fill="${dark}"/>
    ${wheel(38)}${wheel(112)}`,
});

interface Car { el: HTMLDivElement; seat: HTMLDivElement; w: number; seatX: number; behind: number }
function makeCar(spec: { w: number; seatX: number; back: string; front: string }, behind: number): Car {
  const layer = (art: string) => svg(`<svg viewBox="0 0 ${spec.w} 150" aria-hidden="true">${art}</svg>`);
  const seat = h('div', { class: 'seat' });
  const el = h('div', { class: 'train-car' }, layer(spec.back), seat, layer(spec.front));
  el.style.width = `${spec.w}px`;
  return { el, seat, w: spec.w, seatX: spec.seatX, behind };
}

/** A sand timer that shows the wait. It follows the train, not a clock: nothing happens when it runs out. */
function sandTimer(cx: number, cy: number) {
  const el = svg(`<svg class="sand-timer abs pop-in" viewBox="0 0 100 140" width="110" height="154" aria-hidden="true">
    <path d="M24 16 H76 V40 Q76 58 56 70 Q76 82 76 100 V124 H24 V100 Q24 82 44 70 Q24 58 24 40 Z" fill="#eaf7ff" stroke="#fff" stroke-width="5"/>
    <path class="sand top" d="M29 20 H71 V40 Q71 56 50 68 Q29 56 29 40 Z"/>
    <path class="sand bottom" d="M29 120 H71 V100 Q71 84 50 72 Q29 84 29 100 Z"/>
    <rect x="12" y="4" width="76" height="14" rx="7" fill="#b9783f"/><rect x="12" y="122" width="76" height="14" rx="7" fill="#b9783f"/>
  </svg>`);
  el.style.left = `${cx - 55}px`;
  el.style.top = `${cy - 77}px`;
  const top = el.querySelector<SVGPathElement>('.top')!;
  const bottom = el.querySelector<SVGPathElement>('.bottom')!;
  const set = (left: number) => {
    top.style.transform = `scaleY(${Math.max(0.001, left)})`;
    bottom.style.transform = `scaleY(${Math.max(0.001, 1 - left)})`;
  };
  set(1);
  return { el, set };
}

const SIZE = 200; // a chimp standing on the grass
const SEATED = 118; // a chimp in the train
const CHEERS = ['Go, go!', 'Hooray!', 'Choo choo!'];

/**
 * Habit 9, learning to share. A train with one seat: the chimp wants to push in.
 * Stop, hug, choose to wait; cheer while you wait; pass the hat when your turn is done;
 * give a turn away, and it comes back as a ride together.
 */
export async function shareScene(ctx: Ctx) {
  const players = session.players;
  const duo = players.length === 2;
  ctx.root.append(backdrop('hill'));
  ctx.root.append(
    svg(`<svg class="abs" viewBox="0 0 1280 800" width="1280" height="800" style="left:0;top:0;z-index:1;pointer-events:none" aria-hidden="true">
      <ellipse cx="${CX}" cy="${CY}" rx="${RX}" ry="${RY}" fill="none" stroke="#a9773f" stroke-width="30" stroke-dasharray="7 15"/>
      <ellipse cx="${CX}" cy="${CY}" rx="${RX + 11}" ry="${RY + 9}" fill="none" stroke="#6f7a86" stroke-width="5"/>
      <ellipse cx="${CX}" cy="${CY}" rx="${RX - 11}" ry="${RY - 9}" fill="none" stroke="#6f7a86" stroke-width="5"/>
      <rect x="525" y="606" width="230" height="20" rx="9" fill="#efe3cb" stroke="#fff" stroke-width="4"/>
      <g fill="#b9783f"><rect x="${CX - 7}" y="286" width="14" height="118" rx="5"/><rect x="${CX - 62}" y="284" width="124" height="14" rx="7"/></g>
      ${[150, 1130].map((x) => `<g fill="#b9783f"><rect x="${x - 128}" y="636" width="256" height="20" rx="8"/><rect x="${x - 132}" y="690" width="264" height="20" rx="8"/><rect x="${x - 118}" y="650" width="14" height="92" rx="5"/><rect x="${x + 104}" y="650" width="14" height="92" rx="5"/></g>`).join('')}
    </svg>`),
  );
  banners(ctx, players);
  homeButton(ctx);
  // Nana Owl keeps the station from a perch behind the track, where the train never hides her
  const nana = owl(ctx, CX, 292, 132);

  const leftP = players[0];
  const rightP = duo ? players[1] : other(players[0]);
  const L: Actor = { p: leftP, chimp: makeChimp(ctx, leftP, 150, 745, SIZE), ux: duo ? 320 : 640, human: true };
  const R: Actor = { p: rightP, chimp: makeChimp(ctx, rightP, 1130, 745, SIZE, true), ux: duo ? 960 : 640, human: duo };
  const actors = [L, R];
  actors.forEach((a) => (a.chimp.el.style.zIndex = '9'));
  // whose chimp pushes in swaps each time they play, so neither child is always the one who gets it wrong
  const lead = duo && (leftP.plays.share ?? 0) % 2 === 1 ? R : L;
  const friend = lead === L ? R : L;
  const homeX = (a: Actor) => (a === L ? 150 : 1130);
  /** Each child's own spot for the toot button or the sand timer. */
  const spotX = (a: Actor) => (a === L ? 400 : 880);
  const SPOT_Y = 668;

  /* ---------- the train ---------- */
  const engine = makeCar(ENGINE, 0);
  const cars: Car[] = [engine];
  ctx.root.append(engine.el);
  let pos = -QUARTER;
  const place = () =>
    cars.forEach((c) => {
      const p = pointAt(pos - c.behind);
      const s = 0.7 + 0.3 * p.near;
      c.el.style.left = `${p.x - c.w / 2}px`;
      c.el.style.top = `${p.y - 143}px`;
      c.el.style.transform = `scale(${p.right ? s : -s}, ${s})`;
      c.el.style.zIndex = p.near > 0.5 ? '7' : '2';
    });
  place();
  const roll = (to: number, ms: number) =>
    new Promise<void>((res, rej) => {
      const from = pos;
      const t0 = performance.now();
      const step = (now: number) => {
        if (!ctx.alive) return rej(new Cancel());
        const k = Math.min(1, (now - t0) / (FAST ? 40 : ms));
        pos = from + (to - from) * (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);
        place();
        if (k < 1) requestAnimationFrame(step);
        else res();
      };
      requestAnimationFrame(step);
    });
  const steam = () => {
    const p = pointAt(pos);
    const s = 0.7 + 0.3 * p.near;
    const e = h('div', { class: 'steam' });
    e.style.left = `${p.x + (p.right ? 69 : -69) * s - 17}px`;
    e.style.top = `${p.y - 150 * s - 17}px`;
    ctx.root.append(e);
    setTimeout(() => e.remove(), 1000);
  };

  // The train is the most inviting thing on the screen, so a tap on it counts as a toot
  // for whoever's turn it is. The button stays: it is the big, plain target.
  let onTrain: (() => void) | null = null;
  const listen = (c: Car) => ctx.on(c.el, () => onTrain?.());
  listen(engine);

  /* ---------- getting in and out ---------- */
  const sit = (a: Actor, c: Car) => {
    a.chimp.el.remove();
    a.chimp.resize(SEATED);
    Object.assign(a.chimp.el.style, { left: `${c.seatX - SEATED / 2}px`, top: '-22px', zIndex: '' });
    a.chimp.flip(false);
    c.seat.append(a.chimp.el);
    sfx.pop();
  };
  const stepOut = (a: Actor, cx = homeX(a)) => {
    a.chimp.el.remove();
    a.chimp.resize(SIZE);
    stand(a.chimp.el, cx, 745);
    a.chimp.el.style.zIndex = '9';
    a.chimp.flip(a === R);
    ctx.root.append(a.chimp.el);
    sfx.pop();
  };
  const walk = (a: Actor, cx: number, ms: number, ease = 'ease-in-out') => glide(a.chimp.el, cx - SIZE / 2, a.chimp.el.offsetTop, ms, ease);

  /* ---------- the driver's hat: whoever wears it, it is their turn ---------- */
  const hat = emoji('cap', 80, 'hat');
  const takeOff = () => {
    hat.remove();
    actors.forEach((a) => a.chimp.setHat(false));
  };
  const wear = (on: HTMLElement, top = '-7%') => {
    takeOff();
    // on a chimp the hat is part of its head, so it moves with every bounce; the hedgehog stands still
    const chimp = actors.find((a) => a.chimp.el === on)?.chimp;
    if (chimp) return chimp.setHat(true);
    Object.assign(hat.style, { position: 'absolute', left: '27%', top, width: '46%', height: 'auto', zIndex: '3' });
    on.append(hat);
  };
  const headOf = (el: HTMLElement) => ({ x: el.offsetLeft + el.offsetWidth / 2, y: el.offsetTop + 34 });

  /* ---------- cheering: the job of whoever is waiting ---------- */
  const crowd = cheerers(ctx, actors, CHEERS);

  /**
   * Once round the loop, a quarter at a time. `drivers` each get a toot button on their own
   * side; with no driver the train toots itself. `waiters` cheer, and can see the wait on a sand timer.
   */
  const trip = async (drivers: Actor[], waiters: Actor[], line: string) => {
    const tappers = drivers.filter((a) => a.human);
    const watching = waiters.filter((a) => a.human);
    const timers = watching.map((a) => sandTimer(spotX(a), SPOT_Y));
    timers.forEach((t) => ctx.root.append(t.el));
    crowd.start(watching);
    let done = 0;
    let saved = 0;
    let rolling = false;
    let finish!: () => void;
    const finished = new Promise<void>((res) => (finish = res));
    const quarter = async () => {
      sfx.chuff();
      await roll(pos + QUARTER, 900);
      done++;
      timers.forEach((t) => t.set(1 - done / 4));
      // a chimp with no child behind it cheers by itself
      waiters.filter((a) => !a.human).forEach((a) => crowd.cheer(a));
    };
    const run = async () => {
      if (rolling) return;
      rolling = true;
      try {
        while (saved > 0) {
          saved--;
          await quarter();
        }
      } catch {
        return;
      }
      rolling = false;
      if (done >= 4) finish();
    };
    const toot = () => {
      // every tap toots straight away; taps made while the train is moving are saved up
      ctx.poke(); // busy driving: the prompt does not repeat over the child
      sfx.toot();
      steam();
      if (done + saved < 4) saved++;
      void run();
    };
    if (tappers.length) {
      onTrain = () => done < 4 && toot();
      cars.forEach((c) => (c.el.style.pointerEvents = 'auto'));
    }
    const buttons = tappers.map((a) => {
      const b = h('button', { class: 'toot-btn tappable pop-in', 'data-test': `toot-${a.p.id}` }, emoji('train', 100));
      b.style.left = `${spotX(a) - 75}px`;
      b.style.top = `${SPOT_Y - 75}px`;
      ctx.on(b, () => done < 4 && toot());
      ctx.root.append(b);
      return b;
    });
    const waiting = watching.map((a) => a.chimp.el);
    if (tappers.length) {
      if (watching.length) {
        waiting.forEach((el) => el.classList.add('nudge'));
        await forOne(ctx, watching, () => ctx.say('sh.cheer'));
      }
      await forOne(ctx, tappers, () => ctx.prompt(line, [...buttons, ...waiting], finished));
    } else {
      const auto = (async () => {
        for (let i = 0; i < 4; i++) {
          await ctx.wait(i ? 800 : 900); // unhurried, so there is time to cheer
          sfx.toot();
          steam();
          await quarter();
        }
      })();
      auto.catch(() => {});
      if (watching.length) await ctx.prompt('sh.cheer', waiting, auto);
      else await auto;
    }
    onTrain = null;
    cars.forEach((c) => (c.el.style.pointerEvents = ''));
    crowd.stop();
    buttons.forEach((b) => b.remove());
    waiting.forEach((el) => el.classList.remove('nudge'));
    await ctx.wait(500);
    timers.forEach((t) => t.el.remove());
  };

  /**
   * The turn is over, so the hat moves on. Any touch on the hat, or on the chimp who had the turn,
   * sends it. If nobody passes it, Nana Owl does: no stand-off, and the waiting child is never stuck.
   */
  const passHat = async (from: Actor, to: HTMLElement, top?: string) => {
    takeOff();
    const c = centreOf(from.chimp.el);
    const token = tapItem('cap', 110, c.x + (c.x < 640 ? 150 : -150), c.y - 50, 'hat');
    token.style.zIndex = '25';
    ctx.root.append(token);
    if (from.human) {
      const how = await forOne(ctx, from, () =>
        ctx.prompt(
          'sh.give',
          [token],
          Promise.race([
            ctx.tap(token).then(() => 'child'),
            ctx.tap(from.chimp.el).then(() => 'child'),
            ctx.wait(FAST ? 5000 : 17000, true).then(() => 'owl'),
          ]),
        ),
      );
      if (how === 'owl') await ctx.say('sh.owl.help', nana);
    } else await ctx.wait(700);
    token.classList.remove('nudge', 'pop-in');
    sfx.pop();
    const head = headOf(to);
    await moveTo(token, head.x, head.y, 650, 'ease-in-out');
    token.remove();
    wear(to, top);
    sfx.chime();
    await ctx.say('sh.yours', from.chimp);
    if (from.human) {
      // the child has just heard the words; now there is time to say them
      await forOne(ctx, from, async () => {
        const done = sayCue(ctx, from.p, from.chimp.el, 'Your turn!');
        await ctx.say('sh.say2');
        await ctx.wait(3000);
        done();
      });
    }
  };

  /* ---------- the story ---------- */
  sfx.toot();
  void roll(0, 1300).catch(() => {});
  await ctx.say('sh.intro');
  // The hat shows whose turn it is. Nana Owl hands it over where everybody can see,
  // so nobody has to be told in words which chimp was first.
  const gift = emoji('cap', 84, 'abs pop-in');
  Object.assign(gift.style, { left: `${CX - 42}px`, top: '158px', zIndex: '25' });
  ctx.root.append(gift);
  sfx.pop();
  await ctx.wait(450);
  const head = headOf(friend.chimp.el);
  await moveTo(gift, head.x, head.y, 750, 'ease-in-out');
  gift.remove();
  wear(friend.chimp.el);
  sfx.chime();
  friend.chimp.setMood('joy');
  friend.chimp.act('jump', 600);
  await ctx.wait(600);
  friend.chimp.setMood('happy');
  await walk(friend, friend === L ? 320 : 960, 700);

  // the chimp cannot wait: it dashes in front
  const pushSpot = lead === L ? 470 : 810;
  lead.chimp.setMood('excited');
  await ctx.say('sh.mine', lead.chimp);
  sfx.whoosh();
  await walk(lead, pushSpot, 260, 'ease-in');
  lead.chimp.setMood('want');
  friend.chimp.setMood('sad');
  sfx.uhoh();
  await ctx.say('sh.hey', friend.chimp);
  // The child whose chimp was waiting can hug it while the other child does Stop and Choose.
  // It is an invitation: nothing waits for it.
  let comfort: Hug | null = null;
  let comforted = false;
  const offerComfort = () => {
    comforted = false;
    friend.chimp.el.classList.remove('settled');
    friend.chimp.setMood('sad');
    comfort = hugOne(ctx, friend, 'sorry');
    comfort.done.then((hugged) => (comforted = hugged), () => {});
    friend.chimp.el.classList.add('nudge');
  };
  if (friend.human) {
    offerComfort();
    await forOne(ctx, friend, () => ctx.say('s.comfort'));
  }

  await stopStep(ctx, [lead]);
  await hugStep(ctx, [lead]);
  await ctx.say('sh.feel');

  await chooseStep(ctx, lead, [
    {
      id: 'push', pic: 'run', line: 'sh.c.push',
      bad: async () => {
        // deliberately dull: the train does not move, nobody cheers, and the friend is still sad,
        // so the other child's hug is on offer again while this plays out
        if (friend.human && comforted) offerComfort();
        sit(lead, engine);
        await ctx.say('sh.push.result');
        lead.chimp.setMood('sad');
        await ctx.say('sh.push.result2');
        stepOut(lead, pushSpot);
        lead.chimp.setMood('oops');
      },
    },
    { id: 'wait', pic: 'hourglass', line: 'sh.c.wait' },
  ]);

  // the child hears the words first, then has time to say them
  lead.chimp.setMood('happy');
  await ctx.say('sh.first', lead.chimp);
  await forOne(ctx, lead, async () => {
    const done = sayCue(ctx, lead.p, lead.chimp.el, 'You go first!');
    await ctx.say('sh.say');
    await ctx.wait(3000);
    done();
  });
  (comfort as Hug | null)?.cancel();
  friend.chimp.el.classList.remove('nudge', 'settled');
  friend.chimp.setMood('joy');
  await walk(lead, homeX(lead), 600);

  // ----- the friend's turn: one drives, one cheers -----
  sit(friend, engine);
  await trip([friend], [lead], 'sh.drive');
  stepOut(friend);
  friend.chimp.setMood('happy');
  await passHat(friend, lead.chimp.el);
  lead.chimp.setMood('joy');
  await ctx.say('sh.thanks', friend.chimp);

  // ----- the turn that was waited for -----
  sit(lead, engine);
  await ctx.say('sh.came', lead.chimp);
  await trip([lead], [friend], 'sh.drive');
  stepOut(lead);
  lead.chimp.setMood('happy');

  // ----- giving a turn away -----
  const hog = villager(ctx, 'hedgehog', CX, 772, 170);
  hog.cheer();
  hog.el.style.zIndex = '9';
  sfx.chime();
  await ctx.say('sh.hedge', hog);
  await passHat(lead, hog.el, '-1%');
  hog.el.remove();
  hog.el.classList.remove('bob');
  Object.assign(hog.el.style, { width: '124px', height: '124px', left: `${engine.seatX - 62}px`, top: '-12px', zIndex: '' });
  engine.seat.append(hog.el);
  sfx.pop();
  await trip([], actors, '');
  await ctx.say('sh.hedge.yay', hog);

  // ----- and it comes back: everybody rides together -----
  [wagon('#ffb92e', '#e09a12'), wagon('#7c8cf0', '#5a69cf')].forEach((spec, i) => {
    const c = makeCar(spec, 172 + i * 150);
    c.el.classList.add('fade-in');
    cars.push(c);
    listen(c);
    ctx.root.append(c.el);
    sfx.place();
  });
  place();
  await ctx.say('sh.together', hog);
  sit(lead, cars[1]);
  sit(friend, cars[2]);
  actors.forEach((a) => a.chimp.setMood('joy'));
  await trip(actors, [], 'sh.all');
  sfx.yay();
  hearts(ctx.root, CX, 430, 7);
  sparkles(ctx.root, CX, 420, 6);
  if (endings) {
    // The children get the last move, and nothing is summed up first. The play is counted here, once.
    players.forEach((p) => notePlay(p, 'share'));
    await ctx.wait(1200);
    return toEnding('share');
  }
  await ctx.say('sh.done');
  players.forEach((p) => notePlay(p, 'share'));
  await missionCard(ctx, 'mission.share', [
    { pic: 'hand', word: 'Stop', say: 'ms.stop' },
    { pic: 'hourglass', word: 'Wait', say: 'ms.share.2' },
    { pic: 'cap', word: 'Your turn!', say: 'ms.share.3' },
  ]);
  go('disco');
}
