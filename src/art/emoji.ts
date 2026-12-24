/** Picture icons (Twemoji, CC-BY 4.0). Imported one by one so only these ship with the game. */
import happy from '@twemoji/svg/1f600.svg?url';
import sad from '@twemoji/svg/1f622.svg?url';
import cross from '@twemoji/svg/1f620.svg?url';
import worried from '@twemoji/svg/1f61f.svg?url';
import excited from '@twemoji/svg/1f929.svg?url';
import tired from '@twemoji/svg/1f634.svg?url';
import apple from '@twemoji/svg/1f34e.svg?url';
import basket from '@twemoji/svg/1f9fa.svg?url';
import ball from '@twemoji/svg/26bd.svg?url';
import paint from '@twemoji/svg/1f3a8.svg?url';
import biscuit from '@twemoji/svg/1f36a.svg?url';
import heart from '@twemoji/svg/1f497.svg?url';
import picture from '@twemoji/svg/1f5bc.svg?url';
import book from '@twemoji/svg/1f4da.svg?url';
import bricks from '@twemoji/svg/1f9f1.svg?url';
import crayon from '@twemoji/svg/1f58d.svg?url';
import tree from '@twemoji/svg/1f333.svg?url';
import cuddle from '@twemoji/svg/1f917.svg?url';
import hide from '@twemoji/svg/1f648.svg?url';
import run from '@twemoji/svg/1f3c3.svg?url';
import hand from '@twemoji/svg/270b.svg?url';
import lock from '@twemoji/svg/1f512.svg?url';
import tick from '@twemoji/svg/2705.svg?url';
import star from '@twemoji/svg/2b50.svg?url';
import slide from '@twemoji/svg/1f6dd.svg?url';
import lamp from '@twemoji/svg/1f4a1.svg?url';
import moon from '@twemoji/svg/1f319.svg?url';
import flower from '@twemoji/svg/1f338.svg?url';
import teddy from '@twemoji/svg/1f9f8.svg?url';
import cook from '@twemoji/svg/1f373.svg?url';
import family from '@twemoji/svg/1f46a.svg?url';
import music from '@twemoji/svg/1f3b5.svg?url';
import thumb from '@twemoji/svg/1f44d.svg?url';
import train from '@twemoji/svg/1f682.svg?url';
import hourglass from '@twemoji/svg/23f3.svg?url';
import cap from '@twemoji/svg/1f9e2.svg?url';
import footprints from '@twemoji/svg/1f463.svg?url';
import kiwi from '@twemoji/svg/1f95d.svg?url';
import splash from '@twemoji/svg/1f4a6.svg?url';
import frogface from '@twemoji/svg/1f438.svg?url';
import broom from '@twemoji/svg/1f9f9.svg?url';
import puzzle from '@twemoji/svg/1f9e9.svg?url';
import yum from '@twemoji/svg/1f60b.svg?url';
import yuck from '@twemoji/svg/1f616.svg?url';
import kite from '@twemoji/svg/1fa81.svg?url';
import speech from '@twemoji/svg/1f4ac.svg?url';
import fist from '@twemoji/svg/270a.svg?url';
import ladder from '@twemoji/svg/1fa9c.svg?url';
import bubbles from '@twemoji/svg/1fae7.svg?url';
import together from '@twemoji/svg/1f91d.svg?url';
import strong from '@twemoji/svg/1f4aa.svg?url';
import balloon from '@twemoji/svg/1f388.svg?url';
import wind from '@twemoji/svg/1f4a8.svg?url';
import ear from '@twemoji/svg/1f442.svg?url';
import thought from '@twemoji/svg/1f4ad.svg?url';
import think from '@twemoji/svg/1f914.svg?url';
import banana from '@twemoji/svg/1f34c.svg?url';
import storybook from '@twemoji/svg/1f4d6.svg?url';
import drum from '@twemoji/svg/1f941.svg?url';
import { h } from '../core/dom';

export const EMOJI = {
  happy, sad, cross, worried, excited, tired, apple, basket, ball, paint, biscuit, heart, picture, book, bricks,
  crayon, tree, cuddle, hide, run, hand, lock, tick, star, slide, lamp, moon, flower, teddy, cook, family, music, thumb,
  train, hourglass, cap, footprints, kiwi, splash, frogface, broom, puzzle, yum, yuck, kite, speech, fist, ladder, bubbles, together, strong, balloon, wind, ear, thought, think, banana, storybook, drum,
} as const;
export type EmojiName = keyof typeof EMOJI;

export function emoji(name: EmojiName, size = 96, cls = ''): HTMLImageElement {
  const img = h('img', { src: EMOJI[name], class: `emoji e-${name} ${cls}`, draggable: 'false', alt: '' });
  img.style.width = `${size}px`;
  img.style.height = `${size}px`;
  return img;
}

/** Generated artwork in public/art. */
export function art(file: string, cls = ''): HTMLImageElement {
  return h('img', { src: `art/${file}`, class: `art ${cls}`, draggable: 'false', alt: '' });
}

export function backdrop(name: string): HTMLDivElement {
  const d = h('div', { class: `backdrop bg-${name}` });
  d.style.backgroundImage = `url(art/${name}.webp)`;
  return d;
}
