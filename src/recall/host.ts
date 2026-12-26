import { emoji } from '../art/emoji';
import { Creature, DOT } from '../chars/creature';
import { h, place } from '../core/dom';
import { startMusic, stopMusic } from '../core/music';
import { type Ctx, go } from '../core/scene';
import { sfx, unlockAudio } from '../core/sfx';
import { toStage } from '../core/stage';
import { other, save, session, timeLeft } from '../core/store';
import { caption, FAST, hush } from '../core/voice';
import { Paint } from '../show/paint';
import { banner, homeButton, makeChimp, stand } from '../ui/parts';
import { GROUND } from './cast';
import type { Kit, Moment, Sound } from './core';
import { lineId, voiceOf } from './lines';
import type { Rect } from './look';
import { nextVisit } from './memory';

export const load = async (src: string) => {
  const i = new Image();
  i.src = src;
  await i.decode();
  return i;
};

function play(s: Sound, n = 0) {
  switch (s) {
    case 'soft': return sfx.place();
    case 'boom': return sfx.stomp();
    case 'tik': return sfx.tidy(n);
    case 'knee': return sfx.knock();
    case 'stop': case 'hop': return sfx.boing();
    case 'hello': case 'pick': return sfx.pop();
    case 'tuck': case 'miss': return sfx.drop();
    case 'give': return sfx.whoosh();
    case 'pomf': return sfx.plop();
    case 'leap': return sfx.moonhop();
    case 'roll': return sfx.chuff();
    case 'sigh': return sfx.sigh();
    case 'drip': return sfx.bubbles();
    case 'splash': return sfx.splash();
    case 'open': return sfx.cheer();
    case 'light': return n % 3 === 2 ? sfx.sparkle() : undefined;
  }
}

/** The part of a picture the host needs to know about. */
export interface Stage {
  speaker: string;
  step(dt: number): void;
  draw(mirrored: boolean): void;
  rects(): Record<string, Rect>;
  lift?(side: 0 | 1, late?: number): number;
  thud?: number;
}
export interface Show<M extends Moment> {
  id: 'show' | 'share' | 'later';
  /** every button, bottom to top, with its spoken name for a screen reader */
  buttons: Record<string, string>;
  /** things a finger can also push across */
  slides?: string[];
  /** Dot and the children's chimps come for the last beats */
  friends?: boolean;
  model: (kit: Kit, variant: 'A' | 'B') => M;
  view: (m: M, p: Paint) => Stage;
}

/** Runs one ending: voices, fingers, friends and the clock. */
export function host<M extends Moment>(ctx: Ctx, show: Show<M>) {
  const { variant, round: visit } = nextVisit(show.id), mirrored = visit % 2 === 1, duo = session.players.length === 2;
  const X = (x: number) => (mirrored ? 1280 - x : x);
  const canvas = h('canvas', { width: 1280, height: 800, 'data-test': 'recall', style: { position: 'absolute', zIndex: 1 } });
  ctx.root.append(canvas);
  if (save.settings.music && !FAST) startMusic('island');
  ctx.onEnd(stopMusic);

  /* ---------- voices: one at a time; only a child's own move may cut in ---------- */
  let queue: string[] = [], turn = 0, busy = false, warning = false;
  const say = (lines: string[], now = false) => {
    if (warning) return;
    if (now) {
      turn++;
      busy = false;
      hush();
      caption(null);
      queue = [];
    }
    queue.push(...lines);
    if (m) m.talking = busy ? m.talking : queue[0] ?? '';
    if (!busy && m) void speak(turn);
  };
  async function speak(mine: number) {
    busy = true;
    try {
      while (queue.length) {
        const id = (m.talking = queue.shift()!);
        await ctx.say(lineId(id));
        if (mine !== turn) return;
      }
      m.talking = '';
      caption(null);
      busy = false;
    } catch { /* the scene has ended */ }
  }
  let m = undefined as unknown as M;
  m = show.model({ duo, visit, sound: play, say }, variant);
  const view = show.view(m, new Paint(canvas));

  /* ---------- the friends who come for the last few beats ---------- */
  const people = duo ? session.players : [session.players[0], other(session.players[0])];
  const crowd = show.friends ? (() => {
    const dot = new Creature(DOT, 170);
    ctx.onEnd(() => dot.destroy());
    ctx.root.append(dot.el);
    stand(dot.el, X(992), GROUND + 4);
    return [
      ...people.map((p, i) => ({ c: makeChimp(ctx, p, i ? 1150 : 130, GROUND + 26, 190, i === 1), side: (i ? 1 : 0) as 0 | 1, late: 0.05 })),
      { c: dot, side: (mirrored ? 0 : 1) as 0 | 1, late: 0.09 },
    ];
  })() : [];
  const cushions = crowd.map(({ c }) => {
    const x = c.el.offsetLeft + c.el.offsetWidth / 2, y = c.el.offsetTop + c.el.offsetHeight;
    const el = h('div', { class: 'abs' });
    Object.assign(el.style, {
      left: `${x - 88}px`, top: `${y - 34}px`, width: '176px', height: '52px', zIndex: '3', borderRadius: '46% 46% 42% 42%', scale: '0', pointerEvents: 'none',
      background: 'linear-gradient(#ffc3dc, #f2709f 60%, #b93c76)', border: '5px solid #7d2457', transition: 'scale .22s',
    });
    ctx.root.append(el);
    Object.assign(c.el.style, { zIndex: '4', pointerEvents: 'none', translate: '0 420px', transformOrigin: '50% 100%' });
    return el;
  });
  if (duo) session.players.forEach((p, i) => ctx.root.append(banner(p, { x0: i * 640, x1: 640 + i * 640, cx: 320 + i * 640 })));
  homeButton(ctx);

  /* ---------- fingers ---------- */
  const labels: Record<string, string> = show.friends ? { ...show.buttons, left: 'Drum a beat', right: 'Tap a beat' } : show.buttons;
  const ids = Object.keys(labels);
  const buttons = Object.fromEntries(ids.map((id, i) => {
    const b = h('button', { class: 'tappable', 'data-test': `rc-${id}`, 'aria-label': labels[id] });
    b.style.zIndex = String(10 + i);
    b.hidden = true;
    ctx.root.append(b);
    const press = () => {
      unlockAudio();
      m.tap(id);
      frameOnce();
    };
    ctx.on(b, press);
    b.onclick = (e) => { if (ctx.alive && !e.detail) press(); }; // keyboards and switches
    if (show.slides?.includes(id)) {
      // a push across counts as well; a tap is always enough
      let from: { id: number; x: number } | null = null;
      ctx.on(b, (e) => {
        from = { id: e.pointerId, x: toStage(e).x };
        if (e.isTrusted) b.setPointerCapture(e.pointerId);
      });
      b.onpointermove = (e) => {
        if (!from || e.pointerId !== from.id || Math.abs(toStage(e).x - from.x) < 80) return;
        const across = (toStage(e).x - from.x) * (mirrored ? -1 : 1);
        from = null;
        m.slide(across > 0 ? id : `${id}-back`);
      };
      b.onpointerup = b.onpointercancel = () => { from = null; };
    }
    return [id, b];
  })) as Record<string, HTMLButtonElement>;
  const anywhere = () => { unlockAudio(); if (m.phase === 'rest') m.touch(); };
  ctx.root.addEventListener('pointerdown', anywhere, true);
  ctx.onEnd(() => ctx.root.removeEventListener('pointerdown', anywhere, true));
  // Two hands show that both halves are drums. With two children, each stays up until its own child has played.
  const hands = (show.friends ? [0, 1] : []).map((i) => {
    const e = emoji('hand', 96, 'nudge hidden');
    e.setAttribute('data-test', `rc-hand-${i}`);
    place(e, 272 + i * 640, 190);
    Object.assign(e.style, { zIndex: '9', pointerEvents: 'none', filter: 'drop-shadow(0 5px 0 #6b3c74)' });
    ctx.root.append(e);
    return e;
  });

  const old: Record<string, string> = {};
  function layout() {
    const r = view.rects();
    for (const id of ids) {
      const at = r[id], key = at ? at.map(Math.round).join() : '';
      if (key === old[id]) continue;
      old[id] = key;
      buttons[id].hidden = !at;
      if (at) place(buttons[id], mirrored ? 1280 - at[0] - at[2] : at[0], at[1], at[2], at[3]);
    }
  }
  function friends() {
    const resting = m.phase === 'rest' || (m.phase === 'land' && m.age > 1), thud = view.thud ?? 0;
    crowd.forEach(({ c, side, late }, i) => {
      // everyone pops up from below the stage as the drum calls them
      const u = !m.finale ? 0 : m.phase === 'beats' ? Math.min(1, Math.max(0, (m.age - 0.1 - i * 0.12) / 0.3)) : 1;
      const back = 1 - Math.pow(1 - u, 3) + 0.16 * Math.sin(u * Math.PI);
      const up = m.finale ? view.lift!(mirrored ? ((1 - side) as 0 | 1) : side, late) : 0;
      c.el.style.translate = `0 ${420 * (1 - back) - up - (resting ? 12 : 0)}px`;
      c.el.style.scale = `${1 + 0.2 * thud} ${1 - 0.26 * thud}`;
      const mood = resting ? 'calm' : 'joy';
      if (c.mood !== mood) c.setMood(mood);
      cushions[i].style.scale = (m.phase === 'land' && m.age > 0.5) || m.phase === 'rest' ? '1' : '0';
    });
    hands.forEach((e, i) => e.classList.toggle('hidden', !m.invites((mirrored ? 1 - i : i) as 0 | 1)));
  }
  const who: Record<string, string> = { zig: 'zig', v2: 'nib', dot: 'dot' };
  function display() {
    view.speaker = who[voiceOf(m.talking)] ?? '';
    view.draw(mirrored);
    layout();
    friends();
    const facts = { kind: show.id, version: variant, visit, beats: m.rhythm.map((b) => b.side).join(''), phase: m.phase, line: m.talking, host: mirrored ? 'right' : 'left', lit: m.lit, time: m.time.toFixed(2), ...m.facts() };
    for (const [k, v] of Object.entries(facts)) canvas.dataset[k] = String(v);
  }
  /** A touch is answered on the spot, without waiting for the next frame. */
  function frameOnce() {
    if (!ctx.alive) return;
    view.step(1 / 120);
    display();
  }

  let last = performance.now(), raf = 0;
  function frame(now: number) {
    if (!ctx.alive) return;
    if (timeLeft() <= 0) return go('ending');
    if (timeLeft() < 120_000 && !session.warned) {
      session.warned = true;
      say([], true);
      warning = true;
      m.talking = '';
      void ctx.say('hub.warn').then(() => { warning = false; caption(null); }).catch(() => {});
    }
    let dt = Math.max(0, Math.min(0.08, (now - last) / 1000));
    last = now;
    while (dt > 0) {
      const s = Math.min(dt, 1 / 120);
      m.step(s);
      view.step(s);
      dt -= s;
    }
    display();
    if (m.finished) {
      hush();
      return go('hub');
    }
    raf = requestAnimationFrame(frame);
  }
  ctx.onEnd(() => cancelAnimationFrame(raf));
  if (queue.length) {
    // the opening line was asked for while the model was still being made
    m.talking = queue[0];
    void speak(turn);
  }
  frame(last);
}
