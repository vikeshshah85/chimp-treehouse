import { emoji } from '../../art/emoji';
import { DOT, ZIG } from '../../chars/creature';
import { h, svg } from '../../core/dom';
import { glide } from '../../core/input';
import { sfx } from '../../core/sfx';
import { toStage } from '../../core/stage';
import { FAST } from '../../core/voice';
import { GROUND, type Side, SIZE, type Story, type Teller } from '../../scenes/story';
import { moveTo, sparkles } from '../../ui/parts';
import { chooseStep, forOne, hugStep, markStep, stopStep } from '../../ui/routine';
import { Buggy, buggyPic, SEAT2 } from '../../ui/vehicles';

const MID = 640;

/**
 * The Moon Buggy. Two creatures both want to drive, and there is one seat. The children hear how it
 * feels from each side, help both creatures calm down, and find a way: turns, or another seat.
 * Then a hill needs one to hold and one to push. Nobody is the naughty one, and nobody is told off.
 */
export const story: Story = {
  id: 'buggy',
  order: 1,
  backdrop: 'moonbeach',
  weather: 'night',
  music: 'island',
  line: 'i.buggy',
  label: 'Buggy',
  pic: () => buggyPic(118),
  cast: [ZIG, DOT],
  remember: { turns: { line: 'i.turns', by: 0 }, seat: { line: 'i.seat', by: 1 } },
  card: 'mission.buggy',
  steps: [
    { pic: 'hand', word: 'Stop', say: 'ms.stop' },
    { pic: 'ear', word: 'Listen', say: 'ms.buggy.2' },
    { pic: 'together', word: 'Share', say: 'ms.buggy.3' },
  ],
  tell,
};

async function tell(t: Teller): Promise<string> {
  const { ctx, sides } = t;
  const [L, R] = sides;
  const zig = t.who('zig');
  const dot = t.who('dot');
  const buggy = new Buggy(MID, GROUND);
  buggy.el.style.zIndex = '6';
  ctx.root.append(buggy.el);

  /* ---------- 1. both of them want it ---------- */
  await ctx.say('mb.look');
  zig.chimp.setMood('excited');
  dot.chimp.setMood('excited');
  sides.forEach((s) => s.chimp.setAura(0));
  await t.says(zig, 'mb.zig');
  await t.says(dot, 'mb.dot');
  if (t.past === 'turns') await t.says(dot, 'mb.last.turns');
  if (t.past === 'seat') await t.says(zig, 'mb.last.seat');
  // they both jump in, there is not enough room, and out they both tumble
  sfx.whoosh();
  await Promise.all([t.walk(L, MID - 150, 500), t.walk(R, MID + 150, 500)]);
  buggy.seat(L.chimp, 0);
  buggy.seat(R.chimp, 0);
  sides.forEach((s) => s.chimp.setMood('want'));
  buggy.act('squash', 1300);
  sfx.boing();
  await ctx.wait(1300);
  for (const s of sides) {
    buggy.unseat(s.chimp, ctx.root, s.home, GROUND, SIZE);
    s.chimp.el.classList.add(s === L ? 'tumble-l' : 'tumble-r');
    s.chimp.setMood('oops');
    s.chimp.setAura(0);
  }
  sfx.crash();
  await ctx.wait(1000);
  sides.forEach((s) => s.chimp.el.classList.remove('tumble-l', 'tumble-r'));
  sides.forEach((s) => s.chimp.setMood('angry'));
  await ctx.say('mb.one');

  /* ---------- 2. stop, listen to each side, hug ---------- */
  await stopStep(ctx, sides);
  zig.chimp.setMood('grumpy');
  dot.chimp.setMood('sad');
  if (t.duo) {
    await t.listen(zig, 'mb.feel');
    await t.listen(dot, 'mb.feel');
    await ctx.say('mb.ok');
    await hugStep(ctx, sides, 'mb.hug');
  } else {
    t.lookAfter(zig);
    await t.listen(zig, 'mb.feel');
    await hugStep(ctx, [zig], 'mb.hug');
    t.lookAfter(dot);
    await t.listen(dot, 'mb.feel');
    await hugStep(ctx, [dot], 'mb.hug');
    await ctx.say('mb.ok');
  }
  // calmer now, each can see how it is for the other
  sides.forEach((s) => s.chimp.setMood('happy'));
  await t.saysOwn(zig, 'mb.see');
  zig.chimp.act('nod', 500);
  await t.saysOwn(dot, 'mb.see');
  dot.chimp.act('nod', 500);

  /* ---------- 3. and now from the other side ---------- */
  if (t.duo) {
    await ctx.say('mb.swap');
    await t.swap();
  }
  // who has the idea changes from one play to the next; a child alone has the creature they are with
  const lead: Side = t.duo ? sides[Math.floor(t.round / 2) % 2] : sides.find((s) => s.human)!;
  const friend = t.not(lead);

  /* ---------- 4. choose ---------- */
  const crowd = t.cheering(friend, lead, ['Hmm!', 'Ooh!', 'Good idea!']);
  const end = await chooseStep(ctx, lead, [
    {
      id: 'pull', pic: pullPic(), line: 'mb.c.pull',
      bad: async () => {
        // deliberately dull: a tug, a wheel falls over, and there is nothing to ride in
        await Promise.all([t.walk(sides[0], MID - 230, 500), t.walk(sides[1], MID + 230, 500)]);
        t.mood('want');
        buggy.act('tug', 900);
        await ctx.wait(900);
        sfx.drop();
        buggy.broken(true);
        t.mood('sad');
        await ctx.say('mb.pull.1');
        await ctx.say('mb.pull.2');
        sfx.place();
        buggy.broken(false);
        t.mood('happy');
        await Promise.all(sides.map((s) => t.walk(s, s.home, 600)));
      },
    },
    { id: 'turns', pic: turnsPic(), line: 'mb.c.turns' },
    { id: 'seat', pic: seatPic(), line: 'mb.c.seat' },
  ], 'r.choose', 170);
  crowd.stop();

  if (end === 'turns') await turns(t, buggy, lead, friend);
  else await seat(t, buggy, lead, friend);
  await hill(t, buggy, end);
  return end;
}

/* ---------- turns: the friend goes first, then the one who thought of it ---------- */
async function turns(t: Teller, buggy: Buggy, lead: Side, friend: Side) {
  const { ctx } = t;
  await t.saysOwn(lead, 'mb.first');
  await t.invite(lead, 'sh.say', 'You go first!');
  t.love(lead, 3);
  await ride(t, buggy, friend, lead, true);
  await t.saysOwn(friend, 'mb.yours');
  await ride(t, buggy, lead, friend, false);
  t.mood('joy');
}

const goButton = (x: number, y: number, pic: Element, test: string) => {
  const b = h('button', { class: 'toot-btn tappable pop-in', 'data-test': test }, pic);
  Object.assign(b.style, { left: `${x - 75}px`, top: `${y - 75}px` });
  return b;
};

/** One ride: five slow moon hops, one for each tap. The one who waits can cheer. */
async function ride(t: Teller, buggy: Buggy, driver: Side, waiting: Side, first: boolean) {
  const { ctx } = t;
  await t.walk(driver, MID + (driver.home < MID ? -190 : 190), 600);
  sfx.pop();
  buggy.seat(driver.chimp);
  buggy.face(driver.home < MID);
  driver.chimp.setMood('joy');
  const crowd = t.cheering(waiting, driver);
  const mx = (x: number) => (driver.home < MID ? x : 1280 - x);
  const stops = [430, 235, 430, 735, MID].map(mx);
  let at = 0;
  let saved = 0;
  let hopping = false;
  let finish!: () => void;
  const done = new Promise<void>((res) => (finish = res));
  const hop = async () => {
    if (at >= stops.length) return;
    if (hopping) { saved = Math.min(1, saved + 1); return; }
    hopping = true;
    const to = stops[at++];
    buggy.face(to < buggy.el.offsetLeft + 165);
    sfx.moonhop();
    buggy.act('moonhop', 860);
    await moveTo(buggy.el, to, GROUND - 115, 820, 'linear');
    if (!ctx.alive) return;
    sfx.plop();
    dust(t, to);
    hopping = false;
    if (at >= stops.length) return finish();
    if (saved) { saved = 0; void hop(); }
  };
  if (driver.human) {
    const btn = goButton(driver.ux, 330, buggyPic(100), `go-${driver.p.id}`);
    ctx.root.append(btn);
    const tapped = () => { ctx.poke(); void hop(); };
    ctx.on(btn, tapped);
    ctx.on(buggy.el, () => btn.isConnected && tapped());
    buggy.el.style.pointerEvents = 'auto';
    // the child who waits is told once what they can do
    if (first && t.duo) await Promise.race([forOne(ctx, waiting, () => ctx.say('mb.cheer')), done]);
    await forOne(ctx, driver, () => ctx.prompt('mb.hop', [btn], done));
    buggy.el.style.pointerEvents = '';
    btn.remove();
  } else {
    // the game drives, while the child cheers
    const told = ctx.say('mb.cheer');
    await ctx.wait(1200);
    while (at < stops.length) { void hop(); await ctx.wait(1500); }
    await done;
    await told;
  }
  crowd.stop();
  await ctx.wait(300);
  buggy.unseat(driver.chimp, ctx.root, MID + (driver.home < MID ? -190 : 190), GROUND, SIZE);
  driver.chimp.setMood('happy');
  await t.walk(driver, driver.home, 600);
}

/* ---------- another seat: both build it, and it goes on upside down ---------- */
async function seat(t: Teller, buggy: Buggy, lead: Side, friend: Side) {
  const { ctx, sides } = t;
  await t.saysOwn(lead, 'mb.idea');
  await t.invite(lead, 'mb.idea.say', 'A seat for you!');
  t.love(lead, 3);
  await glide(buggy.el, MID - 165, 330, 700, 'ease-in-out');
  await Promise.all([t.walk(sides[0], 400, 600), t.walk(sides[1], 880, 600)]);

  // a wooden box between them: every tap knocks something in, and each side has its own share to do
  const box = h('div', { class: 'abs seat-work', 'data-test': 'seat-work' }, svg(SEAT2));
  Object.assign(box.style, { left: `${MID - 90}px`, top: `${GROUND - 170}px`, width: '180px', height: '180px', zIndex: '8' });
  ctx.root.append(box);
  const each = 5;
  const left = t.duo ? [each, each] : [6, 0];
  const total = left[0] + left[1];
  let working = true;
  let finish!: () => void;
  const built = new Promise<void>((res) => (finish = res));
  const show = () => box.style.setProperty('--made', String(1 - (left[0] + left[1]) / total));
  show();
  const work = (x: number, y: number) => {
    // a tap on the box itself, in the middle, helps whichever side has more left to do
    const i = !t.duo ? 0 : Math.abs(x - MID) < 95 ? (left[0] >= left[1] ? 0 : 1) : x < MID ? 0 : 1;
    sfx.knock();
    const c = sides[t.duo ? i : sides.findIndex((s) => s.human)].chimp;
    c.act('stomp', 350);
    const bang = h('div', { class: 'abs bang' });
    Object.assign(bang.style, { left: `${x - 40}px`, top: `${y - 40}px` });
    ctx.root.append(bang);
    setTimeout(() => bang.remove(), 400);
    if (left[i] > 0) left[i]--;
    show();
    if (left[0] + left[1] === 0 && working) { working = false; finish(); }
  };
  ctx.on(ctx.root, (e) => {
    if (!working || (e.target as Element).closest?.('.home-btn')) return;
    ctx.poke();
    const p = toStage(e);
    work(p.x, p.y);
  });
  await ctx.prompt('mb.build', [box], built);
  sfx.chime();
  sparkles(ctx.root, MID, 640, 5);
  await ctx.wait(400);

  // up it goes ... the wrong way up
  box.classList.add('over');
  t.mood('oops');
  sfx.boing();
  await t.says(t.who('zig'), 'mb.upside');
  sfx.giggle();
  box.classList.add('tappable');
  await ctx.prompt('mb.flip', [box], ctx.tap(box));
  box.classList.add('settled');
  box.classList.remove('over');
  sfx.moonhop();
  await ctx.wait(500);
  await moveTo(box, MID + 66, 420, 500, 'ease-in-out');
  box.remove();
  buggy.twoSeats(true);
  sfx.place();
  await moveTo(buggy.el, MID, GROUND - 115, 700, 'ease-in');
  sfx.plop();
  dust(t, MID);
  await Promise.all([t.walk(sides[0], MID - 190, 500), t.walk(sides[1], MID + 190, 500)]);
  buggy.seat(sides[0].chimp, 0);
  buggy.seat(sides[1].chimp, 1);
  t.mood('joy');
  buggy.act('squash', 1300);
  sfx.boing();
  await t.says(t.who('dot'), 'mb.wobbly');
  sides.forEach((s) => {
    buggy.unseat(s.chimp, ctx.root, MID + (s.home < MID ? -190 : 190), GROUND, SIZE);
    s.chimp.setMood('happy');
  });
  await Promise.all(sides.map((s) => t.walk(s, s.home, 600)));
  void friend;
}

/* ---------- the hill: one holds the ramp, one pushes, and neither can do it alone ---------- */
const HILL = `<svg viewBox="0 0 620 330" width="620" height="330" aria-hidden="true"><path d="M0 330 L34 96 Q40 62 84 58 Q300 30 620 66 V330 Z" fill="#9a90cf"/><path d="M34 96 Q40 62 84 58 Q300 30 620 66 V100 Q300 64 90 92 Q52 96 28 138 Z" fill="#c3bbec"/><g fill="#857abf"><ellipse cx="240" cy="190" rx="54" ry="24"/><ellipse cx="420" cy="250" rx="70" ry="28"/><ellipse cx="500" cy="150" rx="34" ry="15"/><ellipse cx="130" cy="280" rx="34" ry="14"/></g></svg>`;
const TOP = GROUND - 330 + 62; // the flat of the hill

async function hill(t: Teller, buggy: Buggy, end: string) {
  const { ctx, sides } = t;
  // the hill comes from the other side next time, so each child gets to push and to hold
  const flip = t.duo ? t.round % 2 === 1 : sides[1].human;
  const mx = (x: number) => (flip ? 1280 - x : x);
  const pusher = flip ? sides[1] : sides[0];
  const holder = t.not(pusher);

  const mound = h('div', { class: `abs mound${flip ? ' mirror' : ''}` }, svg(HILL));
  Object.assign(mound.style, { left: `${flip ? -640 : 1290}px`, top: `${GROUND - 330 + 8}px`, width: '620px', height: '330px', zIndex: '4' });
  const plank = h('div', { class: 'abs plank wobbly' });
  ctx.root.append(mound, plank);
  // the children's chimps ride in on top of the hill, and wait up there for the buggy
  t.chimps.forEach((c, i) => {
    c.flip(!flip);
    c.el.style.zIndex = '5'; // in front of the hill, standing on it
    c.el.classList.add('fade-out');
    setTimeout(() => {
      if (!ctx.alive) return;
      Object.assign(c.el.style, { left: `${mx(1145 + i * 84) - 52}px`, top: `${TOP + 14 - c.el.offsetHeight}px` });
      c.el.classList.remove('fade-out');
    }, FAST ? 10 : 1500);
  });
  // whoever holds stands behind the ramp, with their hands up under the end of it
  holder.chimp.el.style.zIndex = '5';
  buggy.face(flip);
  buggy.roll(true);
  sfx.chuff();
  await Promise.all([
    glide(mound, flip ? -40 : 700, mound.offsetTop, 1500, 'ease-out'),
    moveTo(buggy.el, mx(395), GROUND - 115, 1300, 'ease-in-out'),
    t.walk(pusher, mx(150), 1300),
    t.walk(holder, mx(738), 1300),
  ]);
  buggy.roll(false);
  buggy.act('bump', 500);
  sfx.drop();
  // from the ground in front of the buggy up to the edge of the hill
  const foot = { x: 545, y: GROUND - 4 };
  const edge = { x: 775, y: TOP + 14 };
  const long = Math.hypot(edge.x - foot.x, edge.y - foot.y);
  const lean = (Math.atan2(edge.y - foot.y, edge.x - foot.x) * 180) / Math.PI;
  Object.assign(plank.style, { left: `${flip ? mx(foot.x) - long : foot.x}px`, top: `${foot.y - 11}px`, width: `${long}px`, transformOrigin: flip ? '100% 50%' : '0 50%', zIndex: '6' });
  plank.style.setProperty('--lean', `${flip ? -lean : lean}deg`);
  plank.classList.add('there');
  sfx.place();
  await ctx.say('mb.hill');

  /* the work */
  const steps = 6;
  let done = 0;
  let again = false;
  let alone = 0;
  let steadyUntil = 0;
  const fingers = new Set<number>();
  const auto = !holder.human;
  const steady = () => auto || fingers.size > 0 || performance.now() < steadyUntil;
  let moving = false;
  let finish!: () => void;
  const up = new Promise<void>((res) => (finish = res));
  const path = (k: number) => {
    // along the flat, up the plank, and onto the top; the buggy leans with the plank
    // (only the last push gets it over the edge, so it never looks finished before it is)
    const x = k >= steps ? 950 : 395 + ((735 - 395) * k) / (steps - 1);
    const onPlank = k >= steps ? 1 : Math.max(0, (x - 430) / 340);
    return { x: mx(x), y: GROUND - 115 + (TOP + 6 - GROUND) * onPlank, tilt: onPlank > 0 && onPlank < 1 ? lean * 0.75 : 0 };
  };
  const push = async () => {
    if (done >= steps) return;
    // a tap while the buggy is still moving counts as the next push
    if (moving) { again = true; return; }
    moving = true;
    pusher.chimp.act('stomp', 350);
    if (!steady()) {
      // on its own a push only rocks the buggy: the ramp has to be held
      sfx.boing();
      buggy.act('rock', 500);
      plank.classList.add('slip');
      holdBtn?.classList.add('nudge');
      // pushing alone a few times: say at once what the other child can do
      if (++alone % 4 === 3) ctx.tell('mb.hold');
      await ctx.wait(500);
      plank.classList.remove('slip');
    } else {
      done++;
      sfx.stomp();
      const p = path(done);
      buggy.el.style.setProperty('--tilt', `${flip ? -p.tilt : p.tilt}deg`);
      const walkTo = Math.min(480, 150 + done * 58);
      void glide(pusher.chimp.el, mx(walkTo) - SIZE / 2, pusher.chimp.el.offsetTop, 380, 'ease-out');
      await moveTo(buggy.el, p.x, p.y, 420, 'ease-out');
      if (done >= steps) finish();
    }
    moving = false;
    if (again) { again = false; void push(); }
  };
  const pushBtn = goButton(t.duo ? pusher.ux : mx(320), 300, arrow(flip), 'push');
  const holdBtn = auto ? null : goButton(holder.ux, 300, emoji('hand', 92), 'hold');
  holdBtn?.classList.add('hold');
  ctx.root.append(pushBtn, ...(holdBtn ? [holdBtn] : []));
  const showHold = () => {
    const s = steady();
    plank.classList.toggle('wobbly', !s);
    holdBtn?.classList.toggle('on', s);
    holder.chimp.setMood(s ? 'joy' : 'happy');
    holder.chimp.el.classList.toggle('bracing', s);
    holder.chimp.setAura(0);
  };
  // pressing and holding is the idea, but a tap also steadies the ramp for three seconds,
  // so a child who taps instead of holding is still a real help
  const down = (e: PointerEvent) => {
    fingers.add(e.pointerId);
    steadyUntil = performance.now() + 3000;
    ctx.poke();
    holdBtn?.classList.remove('nudge');
    sfx.pop();
    showHold();
  };
  const lift = (e: PointerEvent) => { if (fingers.delete(e.pointerId)) steadyUntil = Math.max(steadyUntil, performance.now() + 2500); };
  window.addEventListener('pointerup', lift);
  window.addEventListener('pointercancel', lift);
  const tick = window.setInterval(showHold, 200);
  ctx.onEnd(() => {
    clearInterval(tick);
    window.removeEventListener('pointerup', lift);
    window.removeEventListener('pointercancel', lift);
  });
  if (holdBtn) {
    ctx.on(holdBtn, down);
    ctx.on(holder.chimp.el, (e) => holdBtn.isConnected && down(e));
  }
  const pushed = () => { ctx.poke(); void push(); };
  ctx.on(pushBtn, pushed);
  ctx.on(pusher.chimp.el, () => pushBtn.isConnected && pushed());
  showHold();
  if (auto) {
    await Promise.race([t.saysOwn(holder, 'mb.hold'), up]);
    await ctx.prompt('mb.push', [pushBtn], up);
  } else {
    // each job is said while its own button wiggles; nothing has to wait for the words to finish
    const read = (async () => {
      await ctx.say('mb.hill2');
      holdBtn!.classList.add('nudge');
      await forOne(ctx, holder, () => ctx.say('mb.hold'));
      pushBtn.classList.add('nudge');
      await forOne(ctx, pusher, () => ctx.say('mb.push'));
    })();
    read.catch(() => {});
    await Promise.race([read, up]);
    await ctx.prompt('mb.both', [holdBtn!, pushBtn], up, undefined, true);
  }
  clearInterval(tick);
  pushBtn.remove();
  holdBtn?.remove();
  buggy.el.style.setProperty('--tilt', '0deg');
  plank.classList.remove('wobbly');
  holder.chimp.el.classList.remove('bracing');
  holder.chimp.el.style.zIndex = '7';
  t.mood('joy');
  sfx.yay();
  sparkles(ctx.root, mx(950), TOP - 120, 7);
  await ctx.say('mb.top');

  /* ---------- the big jump, together ---------- */
  await Promise.all(sides.map((s) => glide(s.chimp.el, mx(950) - SIZE / 2, TOP - 230, 650, 'ease-out')));
  buggy.seat(pusher.chimp, 0);
  buggy.seat(holder.chimp, 1);
  t.mood('excited');
  buggy.face(!flip);
  plank.classList.add('fade-out');
  buggy.el.style.pointerEvents = 'auto';
  buggy.el.classList.add('tappable');
  // the buggy is on one child's side, so a tap anywhere will do: either of them can start it
  await ctx.prompt('mb.leap', [buggy.el], new Promise<void>((res) => ctx.on(ctx.root, (e) => { if (!(e.target as Element).closest?.('.home-btn')) res(); })));
  buggy.el.classList.add('settled');
  t.chimps.forEach((c) => c.setMood('joy'));
  sfx.moonhop();
  const whee = t.says(t.who('zig'), 'mb.whee.zig');
  const trail = window.setInterval(() => sparkles(ctx.root, buggy.el.offsetLeft + 165, buggy.el.offsetTop + 130, 1), 260);
  ctx.onEnd(() => clearInterval(trail));
  buggy.el.style.setProperty('--tilt', `${flip ? 9 : -9}deg`);
  await moveTo(buggy.el, MID, 300, 1500, 'cubic-bezier(.2,.7,.5,1)');
  buggy.el.style.setProperty('--tilt', `${flip ? -7 : 7}deg`);
  const landing = moveTo(buggy.el, mx(300), GROUND - 115, 1500, 'cubic-bezier(.5,0,.8,.4)');
  await whee;
  await t.says(t.who('dot'), 'mb.whee.dot');
  await landing;
  clearInterval(trail);
  buggy.el.style.setProperty('--tilt', '0deg');
  sfx.plop();
  dust(t, mx(300));
  buggy.act('squash', 1300);
  // the hill rolls away again, and out they fall, upside down and giggling
  void glide(mound, flip ? -700 : 1300, mound.offsetTop, 1200, 'ease-in');
  t.chimps.forEach((c, i) => void glide(c.el, mx(60 + i * 90) - 52, 628 - c.el.offsetHeight, 1600, 'ease-in-out'));
  await ctx.wait(500);
  const spots = [mx(800), mx(990)]; // clear of the middle, where the tick will be
  [pusher, holder].forEach((s, i) => {
    buggy.unseat(s.chimp, ctx.root, spots[i], GROUND, SIZE);
    s.chimp.el.classList.add('heels');
    s.chimp.setMood('joy');
  });
  const hat = end === 'seat' ? h('div', { class: 'abs seat-hat' }, svg(SEAT2)) : null;
  if (hat) {
    // the home-made seat has come off, and somebody is wearing it
    buggy.twoSeats(false);
    sfx.boing();
  }
  sfx.giggle();
  await ctx.wait(1400);
  sides.forEach((s) => s.chimp.el.classList.remove('heels'));
  if (hat) {
    const z = t.who('zig').chimp.el;
    Object.assign(hat.style, { left: `${z.offsetLeft + SIZE / 2 - 55}px`, top: `${z.offsetTop - 62}px`, zIndex: '9' });
    ctx.root.append(hat);
    t.who('zig').chimp.setMood('oops');
    t.who('zig').chimp.setAura(0);
    await t.says(t.who('zig'), 'mb.end.seat');
    sfx.giggle();
    t.mood('joy');
  } else await t.says(t.who('dot'), 'mb.end.turns');
  markStep(ctx, 'done');
  t.love(sides[0], 3);
  t.love(sides[1], 3);
  await ctx.say(`mb.done.${end}`);
  await ctx.wait(FAST ? 10 : 500);
}

/** A little moon dust where something lands. */
function dust(t: Teller, x: number) {
  const d = h('div', { class: 'abs dust' }, ...Array.from({ length: 6 }, () => h('i')));
  Object.assign(d.style, { left: `${x - 170}px`, top: `${GROUND - 40}px` });
  t.ctx.root.append(d);
  setTimeout(() => d.remove(), 900);
}

const arrow = (left: boolean) =>
  svg(`<svg viewBox="0 0 100 100" width="96" height="96" aria-hidden="true"><path ${left ? 'transform="matrix(-1 0 0 1 100 0)"' : ''} d="M20 80 L70 30 M36 26 H74 V64" fill="none" stroke="#1f6f5b" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/></svg>`);

/* ---------- the pictures on the three cards ---------- */
const card = (...kids: Node[]) => h('div', { class: 'buggy-card' }, ...kids);
function pullPic() {
  const a = emoji('fist', 44, 'l');
  const b = emoji('fist', 44, 'r');
  return card(a, buggyPic(92), b);
}
const face = (kind: 'zig' | 'dot') =>
  svg(kind === 'zig'
    ? '<svg viewBox="0 0 60 60" width="44" height="44" aria-hidden="true"><path d="M10 36 Q8 14 16 16 L22 6 L28 15 L34 4 L39 15 L46 7 L48 18 Q53 18 51 38 Q50 56 30 56 Q11 56 10 36 Z" fill="#4fd1a5"/><circle cx="23" cy="32" r="6" fill="#fff"/><circle cx="38" cy="32" r="6" fill="#fff"/><circle cx="24" cy="33" r="3" fill="#123c34"/><circle cx="37" cy="33" r="3" fill="#123c34"/><path d="M23 43 Q30 50 38 43" stroke="#123c34" stroke-width="3" fill="none" stroke-linecap="round"/></svg>'
    : '<svg viewBox="0 0 60 60" width="44" height="44" aria-hidden="true"><ellipse cx="13" cy="14" rx="7" ry="11" fill="#ff8f7a" transform="rotate(-26 13 14)"/><ellipse cx="47" cy="14" rx="7" ry="11" fill="#ff8f7a" transform="rotate(26 47 14)"/><ellipse cx="30" cy="34" rx="25" ry="22" fill="#ff8f7a"/><circle cx="22" cy="31" r="6" fill="#fff"/><circle cx="38" cy="31" r="6" fill="#fff"/><circle cx="23" cy="32" r="3" fill="#4a1f2b"/><circle cx="37" cy="32" r="3" fill="#4a1f2b"/><path d="M23 43 Q30 50 38 43" stroke="#4a1f2b" stroke-width="3" fill="none" stroke-linecap="round"/></svg>');
function turnsPic() {
  const swap = svg('<svg viewBox="0 0 60 40" width="54" height="36" aria-hidden="true"><g fill="none" stroke="#2f8f6b" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 13 H50 M41 4 L51 13 L41 21"/><path d="M54 29 H10 M19 20 L9 29 L19 38"/></g></svg>');
  return card(h('div', { class: 'top' }, face('zig'), swap, face('dot')), buggyPic(80));
}
function seatPic() {
  // both of them in it at once, side by side
  const pic = buggyPic(136, true);
  pic.classList.add('low');
  return card(h('div', { class: 'top pair' }, face('zig'), face('dot')), pic);
}
