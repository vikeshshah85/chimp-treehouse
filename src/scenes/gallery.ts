import { backdrop } from '../art/emoji';
import { Chimp, COSTUMES, FURS, type Mood } from '../chars/chimp';
import { h } from '../core/dom';
import type { Ctx } from '../core/scene';

/** Not part of the game: a sheet of every mood and costume, for checking the drawings. */
export async function galleryScene(ctx: Ctx) {
  ctx.root.append(backdrop('hill'));
  const moods: Mood[] = ['happy', 'joy', 'calm', 'grumpy', 'angry', 'want', 'sad', 'sorry', 'scared', 'oops', 'excited', 'sleepy', 'proud'];
  moods.forEach((m, i) => {
    const c = new Chimp({ name: '', fur: FURS[i % FURS.length], costume: 'none' }, 150);
    c.setMood(m);
    c.el.style.left = `${20 + (i % 7) * 180}px`;
    c.el.style.top = `${30 + Math.floor(i / 7) * 230}px`;
    const label = h('div', { class: 'abs' }, m);
    Object.assign(label.style, { left: `${60 + (i % 7) * 180}px`, top: `${212 + Math.floor(i / 7) * 230}px`, fontSize: '22px', fontWeight: '700', background: '#fff', padding: '0 8px', borderRadius: '8px' });
    ctx.root.append(c.el, label);
    ctx.onEnd(() => c.destroy());
  });
  COSTUMES.forEach((cos, i) => {
    const c = new Chimp({ name: '', fur: FURS[(i + 2) % FURS.length], costume: cos.id }, 170);
    c.el.style.left = `${10 + i * 180}px`;
    c.el.style.top = '540px';
    ctx.root.append(c.el);
    ctx.onEnd(() => c.destroy());
  });
}

/** Not part of the game: draws the app icon so it can be photographed into public/icons. */
export async function iconScene(ctx: Ctx, params?: { pad?: number }) {
  const box = h('div', { class: 'abs', id: 'icon-box' });
  Object.assign(box.style, { left: '0', top: '0', width: '512px', height: '512px', background: 'radial-gradient(circle at 50% 35%, #ffe07a, #ffb92e 55%, #ff9a2e)', overflow: 'hidden' });
  const pad = params?.pad ?? 0;
  const size = 430 - pad * 2;
  const c = new Chimp({ name: '', fur: '#8b5a3c', costume: 'none' }, size);
  c.setMood('joy');
  c.el.dataset.anim = 'none';
  c.el.classList.add('frozen');
  c.el.style.left = `${(512 - size) / 2}px`;
  c.el.style.top = `${70 + pad * 1.4}px`;
  box.append(c.el);
  ctx.root.append(box);
  ctx.onEnd(() => c.destroy());
}
