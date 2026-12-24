import type { Creature } from '../chars/creature';
import { h, svg } from '../core/dom';
import { stand } from './parts';

/** The boat between the treehouse and the island. With `gift`, the Snow Party's present is on board. */
export const boat = (width: number, gift = false) =>
  svg(`<svg viewBox="0 0 200 180" width="${width}" height="${width * 0.9}" style="overflow:visible" aria-hidden="true">
    <path d="M96 12 V128" stroke="#9a5f33" stroke-width="9" stroke-linecap="round"/><path d="M102 18 Q176 60 170 112 H102 Z" fill="#fff"/><path d="M102 52 Q140 62 166 88 L170 112 H102 Z" fill="#ff8f7a"/><path d="M90 32 Q44 72 40 112 H90 Z" fill="#6f8cff"/>
    ${gift ? '<g transform="translate(20 84)"><rect width="42" height="38" rx="5" fill="#5b8def"/><rect x="17" width="8" height="38" fill="#ffd45e"/><path d="M21 0 Q4 -4 8 -13 Q18 -16 21 0 Q24 -16 34 -13 Q38 -4 21 0 Z" fill="#ffd45e"/></g>' : ''}
    <path d="M12 120 H188 Q178 166 140 166 H60 Q22 166 12 120 Z" fill="#c4783f"/><path d="M12 120 H188 L184 134 H16 Z" fill="#e09a5b"/>
    <path d="M0 162 Q16 150 32 162 T64 162 T96 162 T128 162 T160 162 T200 162 V180 H0 Z" fill="#59c9e6"/></svg>`);

const BACK = `<svg viewBox="0 0 330 230" width="330" height="230" aria-hidden="true">
  <path d="M286 130 V28" stroke="#8b93b8" stroke-width="6" stroke-linecap="round"/><path class="flag" d="M286 28 L324 42 L286 58 Z" fill="#ff5fa2"/>
  <path d="M84 150 V84 Q84 70 98 70 H112 Q120 70 120 84 V150 Z" fill="#4a63c9"/></svg>`;
const WHEEL = (cls: string, x: number) => `<g class="wheel ${cls}"><circle cx="${x}" cy="184" r="42" fill="#3f4775"/><circle cx="${x}" cy="184" r="42" fill="none" stroke="#5a64a0" stroke-width="9" stroke-dasharray="14 12"/><circle cx="${x}" cy="184" r="20" fill="#e9ecff"/><path d="M${x} 168 V200 M${x - 16} 184 H${x + 16}" stroke="#aab2dd" stroke-width="5"/></g>`;
const FRONT = `<svg viewBox="0 0 330 230" width="330" height="230" aria-hidden="true">
  <path d="M34 150 Q30 116 62 116 H286 Q306 116 306 138 V160 Q306 176 290 176 H52 Q36 176 34 150 Z" fill="#6f8cff"/><path d="M34 150 Q30 116 62 116 H286 Q306 116 306 130 H40 Q34 140 34 150 Z" fill="#93a9ff"/>
  <path d="M58 116 Q54 92 38 86" fill="none" stroke="#3f4775" stroke-width="8" stroke-linecap="round"/><circle cx="36" cy="84" r="15" fill="none" stroke="#3f4775" stroke-width="7"/>
  <circle cx="44" cy="146" r="13" fill="#fff3a6" stroke="#fff" stroke-width="4"/><g fill="#ffd45e"><circle cx="176" cy="146" r="11"/><circle cx="212" cy="146" r="11"/><circle cx="248" cy="146" r="11"/></g>
  ${WHEEL('w1', 86)}${WHEEL('w2', 250)}</svg>`;
/** The home-made second seat: a wooden box, a cushion and two springs. */
export const SEAT2 = `<svg viewBox="0 0 110 110" width="110" height="110" style="overflow:visible" aria-hidden="true"><path d="M30 78 l10 8 l-10 8 l10 8 M80 78 l-10 8 l10 8 l-10 8" fill="none" stroke="#8b93b8" stroke-width="6" stroke-linejoin="round"/><path d="M76 4 H96 V76 H76 Z" fill="#b8743c"/><rect x="10" y="56" width="88" height="24" rx="6" fill="#d8955a"/><rect x="12" y="40" width="66" height="20" rx="10" fill="#ff8f7a"/></svg>`;

const SLOT = [150, 228];
const RIDER = 128;

/** The moon buggy. Riders sit inside it (behind its side), so they move with it. */
export class Buggy {
  el = h('div', { class: 'abs buggy', 'data-test': 'buggy' });
  private inner = h('div', { class: 'buggy-in' });
  private riders = h('div', { class: 'riders' });
  private spare = h('div', { class: 'seat2' });
  constructor(cx: number, foot: number) {
    this.spare.append(svg(SEAT2));
    this.inner.append(svg(BACK), this.spare, this.riders, svg(FRONT));
    this.el.append(this.inner);
    Object.assign(this.el.style, { width: '330px', height: '230px' });
    stand(this.el, cx, foot);
  }
  face(left: boolean) {
    this.el.classList.toggle('mirror', !left);
  }
  twoSeats(on: boolean) {
    this.el.classList.toggle('two', on);
  }
  /** Climb in. Slot 0 is the driver's seat. */
  seat(c: Creature, slot = 0) {
    c.resize(RIDER);
    this.riders.append(c.el);
    Object.assign(c.el.style, { left: `${SLOT[slot] - RIDER / 2}px`, top: '-8px', transition: '' });
    c.el.classList.add('riding');
    c.el.style.pointerEvents = 'none';
  }
  /** Climb out and stand on the ground. */
  unseat(c: Creature, root: HTMLElement, cx: number, foot: number, size: number) {
    c.el.classList.remove('riding');
    c.el.style.pointerEvents = '';
    root.append(c.el);
    c.resize(size);
    stand(c.el, cx, foot);
  }
  /** One movement of the whole buggy: hop, bump, sag. */
  act(cls: string, ms: number) {
    this.inner.classList.remove(cls);
    void this.inner.offsetWidth;
    this.inner.classList.add(cls);
    setTimeout(() => this.inner.classList.remove(cls), ms);
  }
  roll(on: boolean) {
    this.el.classList.toggle('rolling', on);
  }
  /** The front wheel is off (or back on). */
  broken(on: boolean) {
    this.el.classList.toggle('broken', on);
  }
}

export const buggyPic = (width = 110, two = false) => {
  const d = h('div', { class: 'buggy-pic' });
  const s = width / 330;
  Object.assign(d.style, { width: `${width}px`, height: `${230 * s}px` });
  const spare = h('div', { class: 'seat2' }, svg(SEAT2));
  const inner = h('div', null, svg(BACK), two && spare, svg(FRONT));
  Object.assign(inner.style, { transform: `scale(${s})`, transformOrigin: '0 0', width: '330px', height: '230px', position: 'relative' });
  d.append(inner);
  return d;
};
