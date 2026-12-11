import { backdrop, emoji } from '../art/emoji';
import { Chimp, COSTUMES, FURS } from '../chars/chimp';
import { KidPuppet } from '../chars/kid';
import { h } from '../core/dom';
import { glide } from '../core/input';
import { go, type Ctx } from '../core/scene';
import { sfx } from '../core/sfx';
import { persist, session, type Profile } from '../core/store';
import { speakText } from '../core/voice';
import { LINES } from '../content/lines';
import { banners, centreOf, fitText, hearts, makeChimp, sparkles, stand, tickButton, zoneOf } from '../ui/parts';
import { practice } from '../ui/practice';
import { type Actor, chooseStep, hugStep, STEPS, stopStep } from '../ui/routine';

const NAMES = ['Bongo', 'Zuzu', 'Momo', 'Noodle', 'Banjo', 'Pickle', 'Pip', 'Kiki', 'Coco', 'Jojo', 'Bobo', 'Wobble'];

/** Meet your chimp: where it hides, what it is, and then make it your own. */
export async function meetScene(ctx: Ctx, params?: { makerOnly?: boolean; story?: boolean }) {
  const players = session.players;
  const n = players.length;
  ctx.root.append(backdrop('hill'));
  banners(ctx, players);
  // each child gets a 640-wide column
  const cols = players.map((_, i) => (n === 1 ? 320 : zoneOf(i, 2).x0));
  const chimps: Chimp[] = [];

  if (!params?.makerOnly) {
    const kids = players.map((p, i) => {
      const k = new KidPuppet(p.kid, 220);
      stand(k.el, cols[i] + 230, 750);
      k.el.style.zIndex = '3';
      k.el.classList.add('tappable');
      k.el.dataset.test = `kid-${p.id}`;
      ctx.root.append(k.el);
      return k;
    });
    players.forEach((p, i) => {
      // only the top of the chimp's head peeks out above the child's hair
      const kidTop = kids[i].el.offsetTop + kids[i].headTop;
      const c = makeChimp(ctx, p, cols[i] + 230, kidTop + 150 * 1.22 * 0.62, 150);
      c.el.style.zIndex = '2';
      c.el.classList.add('wobble');
      chimps.push(c);
    });

    // 1. something is hiding: tap your head to find it
    await ctx.prompt(
      'meet.1',
      kids.map((k) => k.el),
      Promise.all(
        players.map(async (_, i) => {
          await ctx.tap(kids[i].el);
          sfx.boing();
          kids[i].setMood('wow');
          kids[i].el.classList.add('settled');
          kids[i].el.classList.remove('nudge');
          const c = chimps[i];
          c.el.classList.remove('wobble');
          c.el.style.zIndex = '4';
          c.resize(210);
          c.setMood('joy');
          await glide(c.el, cols[i] + 330, 750 - 210 * 1.22, 600);
          sparkles(ctx.root, cols[i] + 435, 560);
        }),
      ),
    );
    await ctx.say('meet.2');
    kids.forEach((k) => k.setMood('happy'));
    chimps.forEach((c) => c.setMood('happy'));
    await ctx.say('meet.3');

    // 2. two parts of the brain
    kids.forEach((k) => k.showBrain('blue'));
    await ctx.say('meet.4');
    kids.forEach((k) => k.showBrain('red'));
    chimps.forEach((c) => c.setMood('excited'));
    await ctx.say('meet.5');
    await ctx.say('meet.5b');
    chimps.forEach((c) => c.setMood('want'));
    sfx.uhoh();
    await ctx.say('meet.want', chimps[0]);
    kids.forEach((k) => k.showBrain('both'));
    await ctx.say('meet.6');
    await ctx.say('meet.6b');
    chimps.forEach((c) => c.setMood('happy'));
    kids.forEach((k) => k.el.classList.add('fade-out'));
    await ctx.wait(400);
    kids.forEach((k) => k.el.remove());

    // 3. the three steps, one at a time, each done on the chimp
    const actors: Actor[] = players.map((p, i) => ({ p, chimp: chimps[i], ux: cols[i] + 320, human: true }));
    const bananas = chimps.map((c) => {
      const at = centreOf(c.el);
      const b = emoji('banana', 110, 'abs bob pop-in');
      Object.assign(b.style, { left: `${at.x + 95}px`, top: '600px', zIndex: '5' });
      ctx.root.append(b);
      return b;
    });
    sfx.pop();
    await ctx.say('meet.banana');
    chimps.forEach((c) => c.setMood('want'));
    sfx.uhoh();
    await ctx.say('meet.want', chimps[0]);
    await ctx.say('meet.s1');
    await stopStep(ctx, actors);
    await ctx.say('meet.s2');
    await hugStep(ctx, actors);
    await ctx.say('meet.s3');
    for (const [i, a] of actors.entries()) {
      await chooseStep(ctx, a, [
        { id: 'ask', pic: 'speech', line: 'meet.c.ask' },
        {
          id: 'grab',
          pic: 'fist',
          line: 'meet.c.grab',
          bad: async () => {
            a.chimp.setMood('oops');
            a.chimp.act('shake', 600);
            sfx.uhoh();
            await ctx.say('meet.grab');
            a.chimp.setMood('calm');
          },
        },
      ]);
      // asking nicely gets the banana
      const at = centreOf(a.chimp.el);
      await glide(bananas[i], at.x - 30, at.y - 40, 500);
      bananas[i].remove();
      a.chimp.setMood('joy');
      sfx.yay();
      hearts(ctx.root, at.x, at.y - 80, 4);
      await ctx.say('t.yum');
    }

    // all three together
    const steps = h('div', { class: 'mission pop-in' }, h('div', { class: 'steps' }));
    steps.style.top = '170px';
    steps.style.minHeight = '0';
    const row = steps.firstElementChild as HTMLElement;
    row.style.gap = '70px';
    row.style.marginTop = '0';
    ctx.root.append(steps);
    STEPS.forEach((st) => {
      const el = h('div', { class: 'step pop-in' }, emoji(st.pic, 120), st.word);
      el.style.fontSize = '40px';
      row.append(el);
    });
    sfx.pop();
    await ctx.say('meet.7');
    await ctx.wait(800);
    steps.remove();

    // 4. now the children do it for real (in the mirror, if a grown-up has switched it on)
    await practice(ctx, chimps);
    if (params?.story) {
      // replayed from the storybook in the treehouse: the chimps are made already
      await ctx.wait(400);
      return go('hub', { up: true });
    }
  } else {
    players.forEach((p, i) => chimps.push(makeChimp(ctx, p, cols[i] + 135, 750, 210)));
  }

  // ----- make your chimp -----
  await Promise.all(chimps.map((c, i) => glide(c.el, cols[i] + 30, 750 - c.size * 1.22, 500)));
  chimps.forEach((c) => c.setMood('happy'));

  const stepOptions = (step: 'fur' | 'costume' | 'name', p: Profile, i: number, chimp: Chimp): HTMLElement[] => {
    const x0 = cols[i] + 262;
    const els: HTMLElement[] = [];
    const add = (el: HTMLElement, x: number, y: number) => {
      el.style.position = 'absolute';
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      el.classList.add('tappable', 'pop-in');
      ctx.root.append(el);
      els.push(el);
    };
    if (step === 'fur') {
      FURS.forEach((fur, k) => {
        const b = h('button', { class: 'swatch', 'data-test': `fur-${p.id}-${k}` });
        Object.assign(b.style, { width: '112px', height: '112px', borderRadius: '50%', background: fur, border: '8px solid #fff', boxShadow: '0 6px 0 rgba(0,0,0,.18)' });
        add(b, x0 + (k % 3) * 124, 215 + Math.floor(k / 3) * 132);
        ctx.on(b, () => {
          p.chimp.fur = fur;
          chimp.setLook(p.chimp);
          chimp.act('jump');
          sfx.pop();
        });
      });
    } else if (step === 'costume') {
      COSTUMES.forEach((cos, k) => {
        const b = h('button', { 'data-test': `cos-${p.id}-${cos.id}` });
        Object.assign(b.style, { width: '108px', height: '128px', borderRadius: '26px', background: 'rgba(255,255,255,.85)', border: '5px solid #fff', boxShadow: '0 5px 0 rgba(0,0,0,.15)' });
        const mini = new Chimp({ ...p.chimp, costume: cos.id }, 84);
        mini.el.style.left = '7px';
        mini.el.style.top = '14px';
        mini.el.style.pointerEvents = 'none';
        ctx.onEnd(() => mini.destroy());
        b.append(mini.el);
        add(b, x0 - 10 + (k % 3) * 122, 190 + Math.floor(k / 3) * 140);
        ctx.on(b, () => {
          p.chimp.costume = cos.id;
          chimp.setLook(p.chimp);
          chimp.act('spin', 700);
          sfx.sparkle();
        });
      });
    } else {
      const base = p.id === 'p1' ? 0 : 6;
      const mine = NAMES.slice(base, base + 6);
      if (!NAMES.includes(p.chimp.name)) mine[0] = p.chimp.name;
      const btns: HTMLElement[] = [];
      mine.forEach((name, k) => {
        const b = h('button', { 'data-test': `name-${p.id}-${k}` }, name);
        Object.assign(b.style, { width: '172px', height: '104px', borderRadius: '26px', background: '#fff', border: '6px solid #fff', boxShadow: '0 6px 0 rgba(0,0,0,.16)', fontSize: '36px', fontWeight: '700' });
        if (name === p.chimp.name) b.style.borderColor = '#58c96b';
        btns.push(b);
        add(b, x0 - 6 + (k % 2) * 186, 196 + Math.floor(k / 2) * 120);
        fitText(b, 36);
        ctx.on(b, () => {
          p.chimp.name = name;
          btns.forEach((o) => (o.style.borderColor = '#fff'));
          b.style.borderColor = '#58c96b';
          chimp.act('nod');
          sfx.pop();
          if (LINES[`name.${name}`]) ctx.tell(`name.${name}`, chimp);
          else void speakText(name);
        });
      });
    }
    return els;
  };

  for (const step of ['fur', 'costume', 'name'] as const) {
    const all: HTMLElement[] = [];
    const ticks = players.map((p, i) => {
      const els = stepOptions(step, p, i, chimps[i]);
      all.push(...els);
      const t = tickButton(cols[i] + 440, 668);
      t.dataset.test = `tick-${p.id}`;
      ctx.root.append(t);
      return { t, els };
    });
    await ctx.prompt(
      `meet.${step}`,
      all,
      Promise.all(
        ticks.map(async ({ t, els }, i) => {
          await ctx.tap(t);
          sfx.chime();
          chimps[i].act('jump');
          t.remove();
          els.forEach((e) => e.remove());
        }),
      ),
    );
    persist();
  }

  players.forEach((p) => (p.met = true));
  persist();
  chimps.forEach((c) => c.setMood('joy'));
  sfx.yay();
  await ctx.say('meet.hello', chimps[0]);
  await ctx.wait(500);
  go(session.checkedIn ? 'hub' : 'checkin');
}
