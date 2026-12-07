import { backdrop } from '../art/emoji';
import { KidPuppet } from '../chars/kid';
import { h, svg } from '../core/dom';
import { go, type Ctx } from '../core/scene';
import { sfx, unlockAudio } from '../core/sfx';
import { goFullscreen } from '../core/stage';
import { isLocked, save, session, startSession } from '../core/store';
import { BUILD, updateAtStart } from '../core/update';
import { grownButton } from '../ui/grown';
import { makeChimp, stand } from '../ui/parts';

/** Title screen. If today's play has finished, the chimps are asleep until tomorrow. */
export async function startScene(ctx: Ctx) {
  updateAtStart();
  const locked = isLocked();
  session.active = false;
  ctx.root.append(backdrop(locked ? 'night' : 'hub'));
  const [a, b] = save.profiles;
  const c1 = makeChimp(ctx, a, 330, 750, 230);
  const c2 = makeChimp(ctx, b, 950, 750, 230, true);
  // each child stands beside their own chimp
  if (!locked) {
    [a, b].forEach((p, i) => {
      const k = new KidPuppet(p.kid, 235);
      stand(k.el, i === 0 ? 125 : 1155, 765);
      ctx.root.append(k.el);
    });
  }
  grownButton(ctx);
  ctx.root.append(h('div', { class: 'build' }, BUILD));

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
      const size = who.length === 1 ? 210 : 150;
      const k = new KidPuppet(p.kid, size);
      const w = parseFloat(k.el.style.width);
      k.el.style.left = who.length === 1 ? `${141 - w / 2}px` : `${71 + i * 140 - w / 2}px`;
      k.el.style.top = who.length === 1 ? '14px' : '78px';
      k.el.style.pointerEvents = 'none';
      card.append(k.el);
    });
    const name = h('div', { class: 'name' }, label);
    if (label.length > 7) name.style.fontSize = label.length > 10 ? '27px' : '35px';
    card.append(name);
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
