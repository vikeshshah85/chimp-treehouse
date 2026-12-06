import { backdrop } from '../art/emoji';
import { KidPuppet } from '../chars/kid';
import { h, svg } from '../core/dom';
import { go, type Ctx } from '../core/scene';
import { sfx, unlockAudio } from '../core/sfx';
import { goFullscreen } from '../core/stage';
import { isLocked, save, session, startSession } from '../core/store';
import { grownButton } from '../ui/grown';
import { makeChimp } from '../ui/parts';

/** Title screen. If today's play has finished, the chimps are asleep until tomorrow. */
export async function startScene(ctx: Ctx) {
  const locked = isLocked();
  session.active = false;
  ctx.root.append(backdrop(locked ? 'night' : 'hub'));
  const [a, b] = save.profiles;
  const c1 = makeChimp(ctx, a, 300, 750, 250);
  const c2 = makeChimp(ctx, b, 980, 750, 250, true);
  grownButton(ctx);

  if (locked) {
    c1.setMood('sleepy');
    c2.setMood('sleepy');
    ctx.root.append(h('div', { class: 'dark on' }));
    ctx.root.append(h('div', { class: 'goodnight' }, 'The chimps are asleep', h('small', null, 'See you tomorrow!')));
    ctx.on(ctx.root, () => {
      unlockAudio();
      sfx.snore();
      ctx.tell('locked');
    });
    return;
  }

  ctx.root.append(h('div', { class: 'title' }, 'Chimp Treehouse', h('small', null, save.setup ? 'Tap to play' : 'Grown-ups: tap to set up')));
  const play = h('button', { class: 'play-btn tappable nudge', 'data-test': 'play' });
  play.append(svg(`<svg viewBox="0 0 60 60"><path d="M14 8 L52 30 L14 52 Z" fill="#fff" stroke="#fff" stroke-width="6" stroke-linejoin="round"/></svg>`));
  ctx.root.append(play);
  [c1, c2].forEach((c) => ctx.on(c.el, () => { unlockAudio(); sfx.boing(); c.act('jump'); }));

  await ctx.tap(play);
  unlockAudio();
  void goFullscreen();
  sfx.yay();
  c1.setMood('joy');
  c2.setMood('joy');
  await ctx.wait(500);
  go(save.setup ? 'who' : 'grownups');
}

/** Who is playing: one child, the other, or both together. */
export async function whoScene(ctx: Ctx) {
  ctx.root.append(backdrop('hub'));
  grownButton(ctx);
  const [a, b] = save.profiles;
  const mk = (x: number, who: typeof save.profiles[number][], label: string, test: string) => {
    const card = h('button', { class: 'who-card tappable pop-in', 'data-test': test });
    card.style.left = `${x}px`;
    card.style.top = '230px';
    card.style.borderColor = who.length === 1 ? who[0].color : '#fff';
    who.forEach((p, i) => {
      const size = who.length === 1 ? 200 : 140;
      const k = new KidPuppet(p.kid, size);
      k.el.style.left = who.length === 1 ? '41px' : `${8 + i * 128}px`;
      k.el.style.top = who.length === 1 ? '22px' : '74px';
      card.append(k.el);
    });
    card.append(h('div', { class: 'name' }, label));
    ctx.root.append(card);
    return card;
  };
  const cards = [mk(100, [a], a.name, 'who-p1'), mk(490, [a, b], 'Together', 'who-both'), mk(880, [b], b.name, 'who-p2')];
  const sets = [[a], [a, b], [b]];
  const i = await ctx.prompt('who.ask', cards, Promise.race(cards.map((c, idx) => ctx.tap(c).then(() => idx))));
  sfx.pop();
  startSession(sets[i]);
  await ctx.wait(250);
  go(sets[i].some((p) => !p.met) ? 'meet' : 'checkin');
}
