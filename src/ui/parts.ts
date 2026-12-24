import { art, emoji, type EmojiName } from '../art/emoji';
import { Chimp } from '../chars/chimp';
import { kidFace, KidPuppet } from '../chars/kid';
import { h, rand, svg } from '../core/dom';
import { glide } from '../core/input';
import { go, type Ctx } from '../core/scene';
import { sfx } from '../core/sfx';
import { toStage } from '../core/stage';
import { type Profile, session } from '../core/store';
import { SHOWN } from '../content/lines';
import { hideCaptions, lineText } from '../core/voice';

/** The part of the screen that belongs to one player. */
export interface Zone { x0: number; x1: number; cx: number }
export function zoneOf(i: number, n: number): Zone {
  if (n <= 1) return { x0: 0, x1: 1280, cx: 640 };
  return i === 0 ? { x0: 0, x1: 640, cx: 320 } : { x0: 640, x1: 1280, cx: 960 };
}

/** Stand an element on the ground: x is its centre, y is where its feet go. */
export function stand(el: HTMLElement, cx: number, footY: number) {
  const w = parseFloat(el.style.width);
  const hgt = parseFloat(el.style.height);
  el.style.position = 'absolute';
  el.style.left = `${cx - w / 2}px`;
  el.style.top = `${footY - hgt}px`;
  return el;
}
export const centreOf = (el: HTMLElement) => ({
  x: el.offsetLeft + el.offsetWidth / 2,
  y: el.offsetTop + el.offsetHeight / 2,
});

export function stopHand(): HTMLButtonElement {
  const b = h('button', { class: 'stop-hand tappable pop-in', 'data-test': 'stop' });
  b.append(
    svg(`<svg viewBox="0 0 100 100"><polygon points="30,4 70,4 96,30 96,70 70,96 30,96 4,70 4,30" fill="#e8483f" stroke="#fff" stroke-width="5" stroke-linejoin="round"/>
      <g fill="#fff"><rect x="35" y="19" width="7" height="24" rx="3.500"/><rect x="44" y="14" width="7" height="29" rx="3.500"/><rect x="53" y="16" width="7" height="27" rx="3.500"/><rect x="62" y="22" width="6.500" height="21" rx="3.200"/>
      <path d="M35 38 H68.500 V48 Q68.500 58 57 58 H47 Q40 58 34 50 L26 40 Q24 35 29 35 Q32 35 35 40 Z"/></g></svg>`),
    h('span', null, 'Stop!'),
  );
  return b;
}

export function hugRing(size: number) {
  const r = size / 2 - 12;
  const c = 2 * Math.PI * r;
  const el = svg(
    `<svg class="hug-ring" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}"><circle class="track" cx="${size / 2}" cy="${size / 2}" r="${r}"/><circle class="fill" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-dasharray="${c}" stroke-dashoffset="${c}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg>`,
  );
  const fill = el.querySelector('.fill') as SVGCircleElement;
  return {
    el,
    set(p: number) {
      fill.style.strokeDashoffset = String(c * (1 - p));
    },
  };
}

export interface CardSpec { id: string; pic: EmojiName | HTMLElement; line: string }
export function cardRow(specs: CardSpec[], small = false) {
  const row = h('div', { class: 'cards' });
  const map = new Map<string, HTMLButtonElement>();
  for (const s of specs) {
    const pic = typeof s.pic === 'string' ? emoji(s.pic, small ? 92 : 130) : s.pic;
    const b = h('button', { class: `card tappable pop-in${small ? ' small' : ''}`, 'data-test': `card-${s.id}` }, pic, h('span', null, lineText(s.line)));
    map.set(s.id, b);
    row.append(b);
  }
  return { row, map };
}
/** Centre a card row on a zone. */
export function placeRow(row: HTMLElement, cx: number, top: number, maxW = 620) {
  row.style.left = `${cx - maxW / 2}px`;
  row.style.width = `${maxW}px`;
  row.style.top = `${top}px`;
  row.style.flexWrap = 'wrap';
}

export function hearts(root: HTMLElement, x: number, y: number, n = 5) {
  for (let i = 0; i < n; i++) {
    const e = emoji('heart', rand(34, 60), 'float-heart');
    e.style.left = `${x + rand(-70, 70)}px`;
    e.style.top = `${y + rand(-40, 30)}px`;
    e.style.animationDelay = `${i * 0.12}s`;
    root.append(e);
    setTimeout(() => e.remove(), 2200);
  }
}
export function sparkles(root: HTMLElement, x: number, y: number, n = 5) {
  for (let i = 0; i < n; i++) {
    const e = emoji('star', rand(26, 50), 'sparkle');
    e.style.left = `${x + rand(-80, 80)}px`;
    e.style.top = `${y + rand(-80, 60)}px`;
    e.style.animationDelay = `${i * 0.07}s`;
    root.append(e);
    setTimeout(() => e.remove(), 1600);
  }
}
export function puff(root: HTMLElement, x: number, y: number, text = 'Grr!', colour = '#e8483f') {
  const e = h('div', { class: 'cloud' }, text);
  e.style.left = `${x + rand(-60, 20)}px`;
  e.style.top = `${y}px`;
  e.style.fontWeight = '700';
  e.style.color = colour;
  e.style.textShadow = '0 3px 0 #fff, 0 -3px 0 #fff, 3px 0 0 #fff, -3px 0 0 #fff';
  root.append(e);
  setTimeout(() => e.remove(), 1100);
  return e;
}

/** A name tag that tells each child which side is theirs. */
export function banner(p: Profile, z: Zone) {
  // sits along the bottom of the child's half, clear of the caption and cards; grows with the name
  const b = h('div', { class: 'banner', 'data-p': p.id }, kidFace(p.kid, 40), h('span', null, p.name));
  b.style.background = p.color;
  b.style.left = `${z.cx}px`;
  if (p.name.length > 9) b.style.fontSize = '22px';
  return b;
}
export function banners(ctx: Ctx, players: Profile[]) {
  if (players.length < 2) return;
  players.forEach((p, i) => ctx.root.append(banner(p, zoneOf(i, 2))));
  ctx.root.append(h('div', { class: 'divider' }));
}

export function tickButton(x: number, y: number) {
  const b = h('button', { class: 'round-btn go tappable pop-in', 'data-test': 'tick' });
  b.append(svg(`<svg viewBox="0 0 60 60" width="76" height="76"><path d="M12 32 L26 46 L50 16" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></svg>`));
  b.style.left = `${x - 65}px`;
  b.style.top = `${y - 65}px`;
  return b;
}

/**
 * A small picture a child taps (an apple, a biscuit, the ball). The picture can be small,
 * but the touch area around it is never less than about 2 cm (130 stage px).
 */
export function tapItem(pic: EmojiName, size: number, cx: number, cy: number, test: string) {
  const box = Math.max(size, 130);
  const el = h('div', { class: 'abs tappable pop-in', 'data-test': test }, emoji(pic, size));
  Object.assign(el.style, { left: `${cx - box / 2}px`, top: `${cy - box / 2}px`, width: `${box}px`, height: `${box}px`, display: 'grid', placeItems: 'center' });
  return el;
}
/**
 * Touch areas are generous, so those of neighbours overlap. Of the things still waiting to be
 * tapped, this is the one whose middle is nearest the finger: what a child touches is what moves.
 */
export function nearestTo<T extends HTMLElement>(e: PointerEvent, els: T[]): T | undefined {
  const p = toStage(e);
  const far = (el: T) => Math.hypot(el.offsetLeft + el.offsetWidth / 2 - p.x, el.offsetTop + el.offsetHeight / 2 - p.y);
  return [...els].sort((a, b) => far(a) - far(b))[0];
}
/** Glide an element so its centre lands on a point. */
export const moveTo = (el: HTMLElement, cx: number, cy: number, ms?: number, ease?: string) =>
  glide(el, cx - el.offsetWidth / 2, cy - el.offsetHeight / 2, ms, ease);

/**
 * "Now you say it": the child's own face with a speech bubble appears over their chimp for as long
 * as the game is listening, so a child who cannot read can see that it is their turn to talk.
 * Returns a function that takes it away.
 */
export function sayCue(ctx: Ctx, p: Profile, chimp: HTMLElement, words: string) {
  const c = centreOf(chimp);
  const el = h('div', { class: 'say-cue' }, h('div', { class: 'say-bubble' }, kidFace(p.kid, 72), h('b', null, words)));
  el.style.left = `${Math.max(190, Math.min(1090, c.x))}px`;
  el.style.top = `${chimp.offsetTop - 118}px`;
  ctx.root.append(el);
  // longer words make a wider bubble: keep all of it on the screen, with its tail over the chimp
  const half = el.offsetWidth / 2 + 10;
  const x = Math.max(half, Math.min(1280 - half, c.x));
  el.style.left = `${x}px`;
  el.style.setProperty('--tail', `${Math.max(-half + 60, Math.min(half - 60, c.x - x))}px`);
  return () => el.remove();
}

/**
 * Make the words on a button fit it. A name typed by a grown-up can be long, or two words: the
 * words may wrap onto lines, and the letters shrink until every line is inside the button.
 * The element must already be on the page.
 */
export function fitText(el: HTMLElement, max: number, min = 16) {
  const words = h('span', null, el.textContent ?? '');
  Object.assign(words.style, { display: 'inline-block', lineHeight: '1.08', maxWidth: '100%' });
  el.replaceChildren(words);
  Object.assign(el.style, { display: 'grid', placeItems: 'center', padding: '0 8px', overflow: 'hidden' });
  for (let size = max; size >= min; size -= 2) {
    el.style.fontSize = `${size}px`;
    // scrollWidth is the widest unbroken word; offsetHeight is all the lines together
    if (words.scrollWidth <= el.clientWidth - 16 && words.offsetHeight <= el.clientHeight - 6) return;
  }
  words.style.overflowWrap = 'anywhere';
}

/** Little house button: back to the treehouse. */
export function homeButton(ctx: Ctx) {
  const b = h('button', { class: 'home-btn tappable', 'data-test': 'home' });
  b.append(svg(`<svg viewBox="0 0 40 40" width="44" height="44"><path d="M6 20 L20 7 L34 20 V34 H24 V25 H16 V34 H6 Z" fill="#1f6f5b" stroke="#1f6f5b" stroke-width="3" stroke-linejoin="round"/></svg>`));
  ctx.on(b, () => {
    sfx.pop();
    go(session.active ? 'hub' : 'start');
  });
  ctx.root.append(b);
  return b;
}

/**
 * "Try it at home": the real-life mission shown to the grown-up and children at the end of a habit.
 * The words are on the card, so the caption at the top stays hidden while it is read: the voice
 * goes through the steps one at a time, and each picture lights up as its step is said. The
 * sentence at the bottom is small, for the grown-up. The tick comes last.
 */
export async function missionCard(ctx: Ctx, line: string, steps: { pic: EmojiName; word: string; say: string }[]) {
  const text = SHOWN[line] ?? '';
  const stepEls = steps.map((s) => h('div', { class: 'step' }, emoji(s.pic, 96), s.word));
  const card = h(
    'div',
    { class: 'mission in-turn pop-in', 'data-test': 'mission' },
    h('h2', null, 'TRY IT AT HOME'),
    h('div', { class: 'steps' }, ...stepEls),
    h('p', { class: 'for-grownups' }, text),
  );
  ctx.root.append(card);
  // the mission is for the real children, so they stand beside it cheering
  const kids = session.players.map((p, i) => {
    const k = new KidPuppet(p.kid, 150);
    stand(k.el, i === 0 ? 95 : 1185, 760);
    k.el.style.zIndex = '31';
    k.el.classList.add('pop-in');
    k.setMood('cheer');
    ctx.root.append(k.el);
    return k;
  });
  sfx.chime();
  // The steps are said first, each picture lighting up as it is said, with nothing else to tap.
  // Only then do the tick and "Tap the tick" appear.
  hideCaptions(true);
  const showCaptions = () => hideCaptions(false);
  const off = ctx.onEnd(showCaptions);
  await ctx.say('mission.intro');
  for (const [i, s] of steps.entries()) {
    stepEls[i].classList.add('lit', 'now');
    sfx.pop();
    await ctx.say(s.say);
    stepEls[i].classList.remove('now');
    await ctx.wait(300);
  }
  showCaptions();
  off();
  const tick = tickButton(640, 650);
  tick.style.zIndex = '31';
  tick.classList.add('pop-in');
  ctx.root.append(tick);
  const tapped = ctx.tap(tick);
  await ctx.prompt('r.tick', [tick], tapped);
  sfx.pop();
  card.remove();
  tick.remove();
  kids.forEach((k) => k.el.remove());
}

/** Make a chimp for a profile, standing at cx. */
export function makeChimp(ctx: Ctx, p: Profile, cx: number, footY = 745, size = 230, facingLeft = false) {
  const c = new Chimp(p.chimp, size);
  stand(c.el, cx, footY);
  c.flip(facingLeft);
  c.el.dataset.test = `chimp-${p.id}`;
  c.voiceTag = p.id === 'p1' ? 'a' : 'b';
  ctx.root.append(c.el);
  ctx.onEnd(() => c.destroy());
  return c;
}

/** A villager with a sad picture and a happy picture. */
export function villager(ctx: Ctx, name: string, cx: number, footY: number, size = 300) {
  const el = h('div', { class: 'abs bob' });
  Object.assign(el.style, { left: `${cx - size / 2}px`, top: `${footY - size}px`, width: `${size}px`, height: `${size}px`, zIndex: '3', transition: 'opacity .4s' });
  const sad = art(`${name}-sad.webp`);
  const happy = art(`${name}-happy.webp`);
  [sad, happy].forEach((i) => Object.assign(i.style, { inset: '0', width: '100%', height: '100%', objectFit: 'contain', transition: 'opacity .4s' }));
  happy.style.opacity = '0';
  el.append(sad, happy);
  ctx.root.append(el);
  return {
    el,
    cheer() {
      happy.style.opacity = '1';
      sad.style.opacity = '0';
    },
    talk(_on: boolean) {},
    async leave() {
      el.style.opacity = '0';
      await ctx.wait(450);
      el.remove();
    },
  };
}

/** Nana Owl, who keeps the treehouse. */
export function owl(ctx: Ctx, cx: number, footY: number, size = 300) {
  const el = art('owl.webp', 'bob pop-in');
  Object.assign(el.style, { left: `${cx - size / 2}px`, top: `${footY - size}px`, width: `${size}px`, height: `${size}px`, objectFit: 'contain', zIndex: '2' });
  ctx.root.append(el);
  return { el, talk(_on: boolean) {} };
}
