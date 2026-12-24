import { EMOJI } from '../art/emoji';
import { h, svg } from '../core/dom';
import type { Talker } from '../core/scene';
import type { ChimpLook } from '../core/store';

export type Mood =
  | 'happy' | 'joy' | 'calm' | 'grumpy' | 'angry' | 'sad' | 'scared'
  | 'sorry' | 'oops' | 'excited' | 'sleepy' | 'proud' | 'want';

/** mouth shape and whole-body movement for each mood (brows, arms and eyes are driven from CSS). */
const MOODS: Record<Mood, { mouth: string; anim: string; aura: number }> = {
  happy: { mouth: 'smile', anim: 'idle', aura: 0 },
  joy: { mouth: 'open', anim: 'bounce', aura: 0 },
  calm: { mouth: 'small', anim: 'idle', aura: 0 },
  grumpy: { mouth: 'frown', anim: 'huff', aura: 0.45 },
  angry: { mouth: 'grit', anim: 'stomp', aura: 1 },
  sad: { mouth: 'frown', anim: 'droop', aura: 0 },
  scared: { mouth: 'o', anim: 'tremble', aura: 0.5 },
  sorry: { mouth: 'wobble', anim: 'droop', aura: 0 },
  oops: { mouth: 'o', anim: 'idle', aura: 0.25 },
  excited: { mouth: 'open', anim: 'bouncefast', aura: 0.55 },
  sleepy: { mouth: 'small', anim: 'sleep', aura: 0 },
  proud: { mouth: 'smile', anim: 'idle', aura: 0 },
  want: { mouth: 'open', anim: 'huff', aura: 0.8 },
};

export const FURS = ['#8b5a3c', '#c98b4b', '#8a8fa3', '#e78bb7', '#3fb8af', '#8e6cef'];

export const COSTUMES: { id: string; label: string }[] = [
  { id: 'none', label: 'Just me' },
  { id: 'snow', label: 'Snow queen' },
  { id: 'pop', label: 'Pop star' },
  { id: 'explorer', label: 'Sea explorer' },
  { id: 'hero', label: 'Hero' },
  { id: 'driver', label: 'Train driver' },
  { id: 'dj', label: 'Robot DJ' },
];

const COSTUME_ART: Record<string, { back?: string; body?: string; face?: string; head?: string }> = {
  none: {},
  snow: {
    back: `<path d="M62 140 Q-8 186 8 228 L192 228 Q208 186 138 140 Z" fill="#bfe9ff"/>
      <g fill="#fff"><circle cx="24" cy="208" r="4"/><circle cx="176" cy="208" r="4"/><circle cx="20" cy="186" r="3"/><circle cx="180" cy="186" r="3"/><circle cx="40" cy="220" r="2.500"/><circle cx="160" cy="220" r="2.500"/></g>`,
    head: `<path d="M70 46 L76 20 L88 38 L100 12 L112 38 L124 20 L130 46 Z" fill="#8fd8ff" stroke="#fff" stroke-width="3.5" stroke-linejoin="round"/>
      <circle cx="100" cy="36" r="5" fill="#fff"/>`,
  },
  pop: {
    body: `<path d="M68 142 L100 170 L132 142 L140 154 L100 190 L60 154 Z" fill="#b455e0"/>
      <path d="M100 150 l3 7 7 0 -5.5 4.5 2 7 -6.500 -4.200 -6.500 4.200 2 -7 -5.500 -4.500 7 0z" fill="#ffd54a"/>`,
    head: `<path d="M100 40 L70 22 Q64 40 74 54 Z" fill="#ff5fa2"/><path d="M100 40 L130 22 Q136 40 126 54 Z" fill="#ff5fa2"/>
      <circle cx="100" cy="41" r="9" fill="#ff8cc0"/>
      <path d="M152 92 Q152 124 126 123" stroke="#3a3a48" stroke-width="4.500" fill="none" stroke-linecap="round"/>
      <circle cx="123" cy="123" r="6.500" fill="#3a3a48"/>`,
  },
  explorer: {
    body: `<ellipse cx="100" cy="142" rx="44" ry="11" fill="#ffb02e"/>`,
    head: `<circle cx="100" cy="84" r="77" fill="rgba(150,225,255,.22)" stroke="#ffb02e" stroke-width="7"/>
      <path d="M52 44 Q70 22 96 18" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round" opacity=".8"/>
      <rect x="92" y="-2" width="16" height="12" rx="4" fill="#ffb02e"/><circle cx="100" cy="-4" r="6" fill="#fff38a"/>`,
  },
  hero: {
    back: `<path d="M62 140 Q-8 186 8 228 L192 228 Q208 186 138 140 Z" fill="#ff8a2a"/>`,
    face: `<path d="M48 70 Q100 56 152 70 L152 92 Q100 102 48 92 Z" fill="#2fbf71"/>`,
    body: `<path d="M100 160 l4 9 10 0 -8 6.500 3 10 -9 -6 -9 6 3 -10 -8 -6.500 10 0z" fill="#ffd54a"/>`,
  },
  driver: {
    body: `<path d="M72 138 L128 138 L100 168 Z" fill="#e8483f"/>`,
    head: `<path d="M56 54 Q58 8 100 8 Q142 8 144 54 Z" fill="#4f86e8"/>
      <g stroke="#fff" stroke-width="3" opacity=".9"><path d="M78 16 L74 54"/><path d="M100 8 L100 54"/><path d="M122 16 L126 54"/></g>
      <path d="M48 54 Q100 40 152 54 Q156 68 100 62 Q44 68 48 54 Z" fill="#2c57ad"/>`,
  },
  dj: {
    head: `<rect x="22" y="66" width="24" height="42" rx="10" fill="#3a3a48"/><rect x="154" y="66" width="24" height="42" rx="10" fill="#3a3a48"/>
      <path d="M42 68 Q40 20 100 20 Q160 20 158 68 Q100 30 42 68 Z" fill="#cfd5de"/>
      <path d="M52 40 Q70 26 92 24" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".7"/>
      <path class="led" d="M48 64 Q100 30 152 64" stroke="#35e0ff" stroke-width="7" stroke-dasharray="9 6" fill="none" stroke-linecap="round"/>
      <path d="M100 20 L100 4" stroke="#8b93a1" stroke-width="4"/><circle class="led-ball" cx="100" cy="2" r="6" fill="#ff5fa2"/>`,
  },
};

function mix(hex: string, withHex: string, amt: number) {
  const p = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
  const a = p(hex);
  const b = p(withHex);
  return `#${a.map((v, i) => Math.round(v + (b[i] - v) * amt).toString(16).padStart(2, '0')).join('')}`;
}

let uid = 0;

const BODY = (id: number) => `
<svg viewBox="0 -12 200 244" class="chimp-svg" aria-hidden="true">
  <defs><radialGradient id="aura${id}"><stop offset="0" stop-color="#ff3b30" stop-opacity=".75"/><stop offset="1" stop-color="#ff3b30" stop-opacity="0"/></radialGradient></defs>
  <circle class="aura" cx="100" cy="118" r="118" fill="url(#aura${id})"/>
  <g class="rig">
    <g class="cos-back"></g>
    <path class="tail" d="M138 188 q36 4 36 -24 q0 -18 -16 -15"/>
    <g class="skin"><ellipse cx="78" cy="216" rx="21" ry="11"/><ellipse cx="122" cy="216" rx="21" ry="11"/></g>
    <ellipse class="fur" cx="100" cy="170" rx="47" ry="45"/>
    <ellipse class="skin" cx="100" cy="177" rx="29" ry="29"/>
    <g class="cos-body"></g>
    <g class="head">
      <circle class="fur" cx="47" cy="86" r="21"/><circle class="skin" cx="47" cy="86" r="12"/>
      <circle class="fur" cx="153" cy="86" r="21"/><circle class="skin" cx="153" cy="86" r="12"/>
      <ellipse class="fur" cx="100" cy="86" rx="54" ry="50"/>
      <path class="fur" d="M88 40 q4 -18 12 -3 q6 -15 12 3 z"/>
      <g class="skin"><circle cx="81" cy="80" r="23"/><circle cx="119" cy="80" r="23"/><ellipse cx="100" cy="106" rx="36" ry="26"/></g>
      <g class="cos-face"></g>
      <g class="cheeks"><circle cx="67" cy="104" r="9"/><circle cx="133" cy="104" r="9"/></g>
      <g class="eye l"><ellipse class="white" cx="81" cy="80" rx="11" ry="12.500"/><circle class="pupil" cx="82" cy="81.500" r="8.200"/><circle class="glint" cx="85" cy="78" r="2.800"/></g>
      <g class="eye r"><ellipse class="white" cx="119" cy="80" rx="11" ry="12.500"/><circle class="pupil" cx="118" cy="81.500" r="8.200"/><circle class="glint" cx="121" cy="78" r="2.800"/></g>
      <path class="brow l" d="M70 61 q10 -5 20 0"/><path class="brow r" d="M110 61 q10 -5 20 0"/>
      <ellipse class="nose" cx="100" cy="98" rx="5" ry="3"/>
      <g class="mouth">
        <path class="m-smile line" d="M83 111 Q100 128 117 111"/>
        <g class="m-open"><path class="hole" d="M81 109 Q100 106 119 109 Q117 134 100 134 Q83 134 81 109 Z"/><path class="tongue" d="M90 127 Q100 119 110 127 Q106 134 100 134 Q94 134 90 127 Z"/></g>
        <path class="m-small line" d="M91 115 Q100 121 109 115"/>
        <path class="m-frown line" d="M84 122 Q100 108 116 122"/>
        <g class="m-grit"><path class="teeth" d="M82 110 Q100 105 118 110 L116 125 Q100 120 84 125 Z"/><path class="line thin" d="M83 117 Q100 113 117 117 M94 108 L94 122 M106 108 L106 122"/></g>
        <ellipse class="m-o hole" cx="100" cy="118" rx="9" ry="11"/>
        <path class="m-wobble line" d="M84 119 Q92 111 100 118 Q108 125 116 116"/>
      </g>
      <path class="tear" d="M66 92 q-6 10 0 14 q6 -4 0 -14 z"/>
      <g class="cos-head"></g>
    </g>
    <g class="arm l"><path class="limb" d="M60 152 L38 196"/><circle class="skin" cx="37" cy="199" r="10.500"/></g>
    <g class="arm r"><path class="limb" d="M140 152 L162 196"/><circle class="skin" cx="163" cy="199" r="10.500"/></g>
    <g class="zzz"><text x="150" y="40">z</text><text x="164" y="22">z</text></g>
  </g>
</svg>`;

/** A living chimp puppet: blinks, breathes, talks and shows how it feels. */
export class Chimp implements Talker {
  el: HTMLDivElement;
  mood: Mood = 'happy';
  /** which recorded voice this chimp speaks with */
  voiceTag?: string;
  private blinkTimer = 0;
  private talkTimer = 0;
  private actTimer = 0;
  private id = ++uid;

  constructor(public look: ChimpLook, public size = 230, body: (id: number) => string = BODY) {
    this.el = h('div', { class: 'chimp' });
    this.el.append(svg(body(this.id)));
    this.resize(size);
    this.setLook(look);
    this.setMood('happy');
    const blink = () => {
      this.el.classList.add('blink');
      setTimeout(() => this.el.classList.remove('blink'), 130);
      this.blinkTimer = window.setTimeout(blink, 1800 + Math.random() * 3200);
    };
    this.blinkTimer = window.setTimeout(blink, 600 + Math.random() * 2500);
  }

  resize(size: number) {
    this.size = size;
    this.el.style.width = `${size}px`;
    this.el.style.height = `${size * 1.22}px`;
  }

  setLook(look: ChimpLook) {
    this.look = look;
    const s = this.el.style;
    s.setProperty('--fur', look.fur);
    s.setProperty('--skin', mix(look.fur, '#ffeedd', 0.7));
    s.setProperty('--dark', mix(look.fur, '#1a1020', 0.72));
    s.setProperty('--limb', mix(look.fur, '#1a1020', 0.14));
    const art = COSTUME_ART[look.costume] ?? {};
    (['back', 'body', 'face', 'head'] as const).forEach((slot) => {
      this.el.querySelector(`.cos-${slot}`)!.innerHTML = art[slot] ?? '';
    });
    this.el.dataset.costume = look.costume;
  }

  setMood(m: Mood) {
    this.mood = m;
    const cfg = MOODS[m];
    this.el.dataset.mood = m;
    this.el.dataset.mouth = cfg.mouth;
    this.el.dataset.anim = cfg.anim;
    this.el.style.setProperty('--aura', String(cfg.aura));
  }

  /** Fade the red "chimp is taking over" glow. 0 = calm, 1 = full. */
  setAura(v: number) {
    this.el.style.setProperty('--aura', String(v));
  }

  talk(on: boolean) {
    clearInterval(this.talkTimer);
    const rest = MOODS[this.mood].mouth;
    if (!on) {
      this.el.dataset.mouth = rest;
      return;
    }
    let open = false;
    this.talkTimer = window.setInterval(() => {
      open = !open;
      this.el.dataset.mouth = open ? 'open' : rest === 'open' ? 'small' : rest;
    }, 150);
  }

  /** A one-off movement: jump, spin, stomp, shake, wave, nod, zoom. */
  act(name: string, ms = 600) {
    clearTimeout(this.actTimer);
    this.el.classList.remove(...[...this.el.classList].filter((c) => c.startsWith('act-')));
    void this.el.offsetWidth;
    this.el.classList.add(`act-${name}`);
    this.actTimer = window.setTimeout(() => this.el.classList.remove(`act-${name}`), ms);
  }

  /** Show one of the three steps with the body: a hand up, a hug, a tap on the head (null: none). */
  pose(p: 'stop' | 'hug' | 'choose' | null) {
    if (p) this.el.dataset.pose = p;
    else delete this.el.dataset.pose;
  }

  flip(on: boolean) {
    this.el.classList.toggle('flip', on);
  }

  /**
   * Put the red turn hat on, or take it off. The hat is part of the head, so it bounces, dances,
   * nods and tilts with the chimp (a picture laid over the top would stay still while the chimp moves).
   */
  setHat(on: boolean) {
    this.el.querySelector('.hat')?.remove();
    if (!on) return;
    const hat = svg(`<svg><image class="hat e-cap" href="${EMOJI.cap}" x="54" y="-30" width="92" height="92"/></svg>`).firstElementChild!;
    this.el.querySelector('.head')!.append(hat);
  }

  destroy() {
    clearTimeout(this.blinkTimer);
    clearInterval(this.talkTimer);
    clearTimeout(this.actTimer);
  }
}
