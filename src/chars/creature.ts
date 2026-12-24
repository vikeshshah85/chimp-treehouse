import { Chimp } from './chimp';

/**
 * The creatures who live on the island. They are built on the chimp puppet: the same moods, mouths,
 * arms and movements work on them, and so do Stop, Hug and Choose. Only the drawing is different.
 */
export interface CreatureLook { id: string; name: string; fur: string; skin: string; dark: string; body: (id: number) => string }

const FACE = (dy = 0) => `
  <g class="cheeks"><circle cx="62" cy="${106 + dy}" r="9"/><circle cx="138" cy="${106 + dy}" r="9"/></g>
  <g class="eye l"><ellipse class="white" cx="81" cy="80" rx="15" ry="17"/><circle class="pupil" cx="83" cy="82" r="10"/><circle class="glint" cx="87" cy="77" r="3.500"/></g>
  <g class="eye r"><ellipse class="white" cx="119" cy="80" rx="15" ry="17"/><circle class="pupil" cx="117" cy="82" r="10"/><circle class="glint" cx="121" cy="77" r="3.500"/></g>
  <path class="brow l" d="M68 57 q12 -6 24 0"/><path class="brow r" d="M108 57 q12 -6 24 0"/>
  <g class="mouth">
    <path class="m-smile line" d="M83 111 Q100 128 117 111"/>
    <g class="m-open"><path class="hole" d="M81 109 Q100 106 119 109 Q117 134 100 134 Q83 134 81 109 Z"/><path class="tongue" d="M90 127 Q100 119 110 127 Q106 134 100 134 Q94 134 90 127 Z"/></g>
    <path class="m-small line" d="M91 115 Q100 121 109 115"/>
    <path class="m-frown line" d="M84 122 Q100 108 116 122"/>
    <g class="m-grit"><path class="teeth" d="M82 110 Q100 105 118 110 L116 125 Q100 120 84 125 Z"/></g>
    <ellipse class="m-o hole" cx="100" cy="118" rx="9" ry="11"/>
    <path class="m-wobble line" d="M84 119 Q92 111 100 118 Q108 125 116 116"/>
  </g>
  <path class="tear" d="M62 94 q-6 10 0 14 q6 -4 0 -14 z"/>`;

const FRAME = (id: number, back: string, head: string) => `
<svg viewBox="0 -12 200 244" class="chimp-svg" aria-hidden="true">
  <defs><radialGradient id="aurac${id}"><stop offset="0" stop-color="#ff3b30" stop-opacity=".75"/><stop offset="1" stop-color="#ff3b30" stop-opacity="0"/></radialGradient></defs>
  <circle class="aura" cx="100" cy="118" r="118" fill="url(#aurac${id})"/>
  <g class="rig">
    <g class="cos-back"></g>${back}<g class="cos-body"></g>
    <g class="arm l"><path class="limb" d="M60 152 L36 190"/><circle class="fur" cx="35" cy="193" r="12"/></g>
    <g class="arm r"><path class="limb" d="M140 152 L164 190"/><circle class="fur" cx="165" cy="193" r="12"/></g>
    <g class="head">${head}<g class="cos-face"></g><g class="cos-head"></g></g>
    <g class="zzz"><text x="150" y="40">z</text><text x="164" y="22">z</text></g>
  </g>
</svg>`;

/** Zig: tall, minty and spiky on top, with a crooked aerial. */
export const ZIG: CreatureLook = {
  id: 'zig', name: 'Zig', fur: '#4fd1a5', skin: '#d6fbe9', dark: '#123c34',
  body: (id) => FRAME(id,
    `<g class="fur"><rect x="68" y="196" width="22" height="30" rx="11"/><rect x="110" y="196" width="22" height="30" rx="11"/></g>
     <path class="fur" d="M58 120 Q58 214 100 214 Q142 214 142 120 Z"/><ellipse class="skin" cx="100" cy="176" rx="26" ry="28"/>`,
    `<path d="M100 34 L90 18 L108 8 L98 -6" fill="none" stroke="var(--limb)" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="98" cy="-4" r="9" fill="#ffd45e"/>
     <path class="fur" d="M50 92 Q46 34 62 40 L74 20 L86 38 L100 16 L114 38 L126 20 L138 40 Q154 34 150 92 Q150 142 100 142 Q50 142 50 92 Z"/>
     <ellipse class="skin" cx="100" cy="112" rx="38" ry="25"/>${FACE()}`),
};

/** Dot: round as a ball, coral pink with cream spots and two soft ears. */
export const DOT: CreatureLook = {
  id: 'dot', name: 'Dot', fur: '#ff8f7a', skin: '#ffe9d6', dark: '#4a1f2b',
  body: (id) => FRAME(id,
    `<g class="fur"><ellipse cx="76" cy="217" rx="21" ry="12"/><ellipse cx="124" cy="217" rx="21" ry="12"/></g>
     <ellipse class="fur" cx="100" cy="160" rx="62" ry="58"/><ellipse class="skin" cx="100" cy="178" rx="34" ry="28"/>
     <g class="skin" opacity=".9"><circle cx="52" cy="160" r="8"/><circle cx="150" cy="168" r="9"/><circle cx="146" cy="142" r="5.500"/></g>`,
    `<g class="fur"><ellipse cx="50" cy="34" rx="17" ry="27" transform="rotate(-26 50 34)"/><ellipse cx="150" cy="34" rx="17" ry="27" transform="rotate(26 150 34)"/></g>
     <g class="skin"><ellipse cx="51" cy="36" rx="8" ry="16" transform="rotate(-26 51 36)"/><ellipse cx="149" cy="36" rx="8" ry="16" transform="rotate(26 149 36)"/></g>
     <ellipse class="fur" cx="100" cy="88" rx="66" ry="56"/>
     <g class="skin" opacity=".9"><circle cx="100" cy="42" r="8"/><circle cx="80" cy="48" r="5"/><circle cx="121" cy="50" r="6"/></g>
     <ellipse class="skin" cx="100" cy="114" rx="40" ry="24"/>${FACE()}`),
};

export class Creature extends Chimp {
  constructor(public kind: CreatureLook, size = 190) {
    super({ name: kind.name, fur: kind.fur, costume: 'none' }, size, kind.body);
    this.el.classList.add('creature');
    this.el.dataset.test = kind.id;
    this.el.style.setProperty('--skin', kind.skin);
    this.el.style.setProperty('--dark', kind.dark);
  }
}
