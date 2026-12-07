import { h, svg } from '../core/dom';
import type { KidLook } from '../core/store';

export const SKINS = ['#f6d3b3', '#e9b98f', '#d9a273', '#b97f55', '#8d5a3b', '#5e3a26'];
export const HAIRS = ['#1f1a17', '#3a2a22', '#6b4226', '#a8672e', '#e0b55a', '#c8452e'];
export const HAIR_STYLES = ['short', 'curly', 'long', 'bunches', 'bun'];
export const TOPS = ['#3fb8af', '#ff7a6b', '#ffb92e', '#9b6bf2', '#4f86e8', '#5bb974'];

export type KidMood = 'happy' | 'sad' | 'wow' | 'cheer';

/**
 * Illustrated portraits in public/art (kid-<id>-happy/wow/cheer.webp).
 * headX/headY: centre of the head as a fraction of the picture; headR: its radius.
 */
export const PORTRAITS: Record<'a' | 'b', { headX: number; headY: number; headR: number }> = {
  a: { headX: 0.5, headY: 0.215, headR: 0.16 },
  b: { headX: 0.5, headY: 0.235, headR: 0.175 },
};

const HAIR: Record<string, { back?: string; front: string }> = {
  short: { front: `<path d="M47 96 Q42 38 100 38 Q158 38 153 96 Q142 64 100 62 Q58 64 47 96 Z"/>` },
  curly: {
    front: `<g><circle cx="58" cy="70" r="18"/><circle cx="76" cy="52" r="19"/><circle cx="100" cy="46" r="20"/><circle cx="124" cy="52" r="19"/><circle cx="142" cy="70" r="18"/><circle cx="50" cy="90" r="13"/><circle cx="150" cy="90" r="13"/></g>`,
  },
  long: {
    back: `<path d="M44 100 Q38 34 100 34 Q162 34 156 100 L162 176 Q134 186 126 152 L74 152 Q66 186 38 176 Z"/>`,
    front: `<path d="M47 96 Q44 40 100 40 Q156 40 153 96 Q138 60 100 66 Q62 60 47 96 Z"/>`,
  },
  bunches: {
    back: `<circle cx="36" cy="112" r="20"/><circle cx="164" cy="112" r="20"/>`,
    front: `<path d="M47 96 Q42 38 100 38 Q158 38 153 96 Q142 64 100 62 Q58 64 47 96 Z"/>`,
  },
  bun: {
    back: `<circle cx="100" cy="30" r="20"/>`,
    front: `<path d="M47 96 Q42 38 100 38 Q158 38 153 96 Q142 64 100 62 Q58 64 47 96 Z"/>`,
  },
};

const BODY = `
<svg viewBox="0 0 200 270" class="kid-svg" aria-hidden="true">
  <g class="k-hair k-hair-back"></g>
  <g class="k-legs"><rect x="74" y="214" width="22" height="40" rx="9"/><rect x="104" y="214" width="22" height="40" rx="9"/></g>
  <g class="k-shoes"><ellipse cx="82" cy="257" rx="17" ry="9"/><ellipse cx="118" cy="257" rx="17" ry="9"/></g>
  <g class="k-arm l"><path class="k-skin-line" d="M68 170 L52 214"/><path class="k-top-line" d="M70 166 L62 190"/></g>
  <g class="k-arm r"><path class="k-skin-line" d="M132 170 L148 214"/><path class="k-top-line" d="M130 166 L138 190"/></g>
  <rect class="k-top" x="64" y="150" width="72" height="78" rx="24"/>
  <rect class="k-skin" x="90" y="136" width="20" height="22" rx="8"/>
  <circle class="k-skin" cx="46" cy="100" r="11"/><circle class="k-skin" cx="154" cy="100" r="11"/>
  <circle class="k-skin" cx="100" cy="96" r="54"/>
  <g class="brain"><circle class="brain-red" cx="84" cy="66" r="17"/><circle class="brain-blue" cx="118" cy="64" r="17"/></g>
  <g class="k-hair k-hair-front"></g>
  <g class="k-cheeks"><circle cx="68" cy="112" r="9"/><circle cx="132" cy="112" r="9"/></g>
  <g class="k-eyes"><circle cx="81" cy="98" r="6"/><circle cx="119" cy="98" r="6"/></g>
  <g class="k-mouth">
    <path class="km-happy" d="M84 116 Q100 132 116 116"/>
    <path class="km-sad" d="M86 126 Q100 114 114 126"/>
    <ellipse class="km-wow" cx="100" cy="122" rx="7" ry="9"/>
  </g>
</svg>`;

/**
 * A child in the game: either an illustrated portrait, or a simple drawn figure
 * that a grown-up can adjust. `size` is roughly the figure's width; it stands about 1.35x that tall.
 */
export class KidPuppet {
  el: HTMLDivElement;
  private pic: 'a' | 'b' | null = null;

  constructor(public look: KidLook, private size = 200) {
    this.el = h('div', { class: 'kid' });
    this.setLook(look);
    this.setMood('happy');
  }

  setLook(look: KidLook) {
    this.look = look;
    this.pic = look.pic === 'a' || look.pic === 'b' ? look.pic : null;
    const tall = this.size * 1.35;
    this.el.replaceChildren();
    this.el.classList.toggle('kid-pic', !!this.pic);
    if (this.pic) {
      // square pictures: the figure fills the height
      this.el.style.width = `${tall}px`;
      this.el.style.height = `${tall}px`;
      for (const mood of ['happy', 'wow', 'cheer']) {
        this.el.append(h('img', { src: `art/kid-${this.pic}-${mood}.webp`, class: `kp kp-${mood}`, draggable: 'false', alt: '' }));
      }
      const spot = PORTRAITS[this.pic];
      const glow = (cls: string, dx: number) => {
        const g = h('div', { class: `kbrain ${cls}` });
        const r = spot.headR * 0.42 * tall;
        Object.assign(g.style, { width: `${r * 2}px`, height: `${r * 2}px`, left: `${(spot.headX + dx * spot.headR) * tall - r}px`, top: `${(spot.headY - spot.headR * 0.35) * tall - r}px` });
        return g;
      };
      this.el.append(glow('kbrain-red', -0.42), glow('kbrain-blue', 0.42));
      return;
    }
    this.el.style.width = `${this.size}px`;
    this.el.style.height = `${tall}px`;
    this.el.append(svg(BODY));
    const s = this.el.style;
    s.setProperty('--kskin', look.skin);
    s.setProperty('--khair', look.hair);
    s.setProperty('--ktop', look.top);
    const art = HAIR[look.style] ?? HAIR.short;
    this.el.querySelector('.k-hair-back')!.innerHTML = art.back ?? '';
    this.el.querySelector('.k-hair-front')!.innerHTML = art.front;
  }

  setMood(m: KidMood) {
    this.el.dataset.mood = this.pic ? (m === 'sad' ? 'happy' : m) : m === 'cheer' ? 'happy' : m;
  }

  showBrain(which: 'none' | 'both' | 'red' | 'blue') {
    this.el.dataset.brain = which;
  }

  /** Where the top of the head is, as an offset from the top of the element (for the hiding chimp). */
  get headTop() {
    const tall = this.size * 1.35;
    if (this.pic) return (PORTRAITS[this.pic].headY - PORTRAITS[this.pic].headR) * tall;
    return (42 / 270) * tall;
  }
}

/** A small round picture of a child's face, for name tags. */
export function kidFace(look: KidLook, d = 34): HTMLElement {
  const dot = h('div', { class: 'dot' });
  Object.assign(dot.style, { width: `${d}px`, height: `${d}px`, position: 'relative', overflow: 'hidden', borderRadius: '50%', flex: `0 0 ${d}px` });
  if (look.pic === 'a' || look.pic === 'b') {
    const spot = PORTRAITS[look.pic];
    const full = d / (spot.headR * 2.3); // picture size that makes the head fill the dot
    const img = h('img', { src: `art/kid-${look.pic}-happy.webp`, draggable: 'false', alt: '' });
    Object.assign(img.style, { position: 'absolute', width: `${full}px`, height: `${full}px`, left: `${d / 2 - spot.headX * full}px`, top: `${d / 2 - spot.headY * full}px` });
    dot.append(img);
  } else {
    const k = new KidPuppet(look, d * 1.15);
    Object.assign(k.el.style, { position: 'absolute', left: `${-d * 0.075}px`, top: `${-d * 0.1}px` });
    dot.append(k.el);
  }
  return dot;
}
