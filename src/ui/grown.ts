import { emoji } from '../art/emoji';
import { h } from '../core/dom';
import { go, type Ctx } from '../core/scene';
import { overlayRoot } from '../core/stage';
import { FAST } from '../core/voice';

/** Small padlock in the corner. A grown-up holds it for two seconds, then answers a sum. */
export function grownButton(ctx: Ctx) {
  const b = h('button', { class: 'grown tappable', 'data-test': 'grown', 'aria-label': 'Grown-ups' }, emoji('lock', 34), h('div', { class: 'ring' }));
  let t = 0;
  const start = () => {
    b.classList.add('holding');
    t = window.setTimeout(() => {
      b.classList.remove('holding');
      gate(() => go('grownups'));
    }, FAST ? 30 : 2000);
  };
  const cancel = () => {
    clearTimeout(t);
    b.classList.remove('holding');
  };
  b.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    start();
  });
  b.addEventListener('pointerup', cancel);
  b.addEventListener('pointerleave', cancel);
  b.addEventListener('pointercancel', cancel);
  ctx.onEnd(cancel);
  ctx.root.append(b);
  return b;
}

function gate(onPass: () => void) {
  const a = 3 + Math.floor(Math.random() * 6);
  const b = 4 + Math.floor(Math.random() * 5);
  const right = a * b;
  const answers = [right, right + a, right - b].sort(() => Math.random() - 0.5);
  const el = h(
    'div',
    { class: 'gate' },
    h(
      'div',
      { class: 'box' },
      h('div', null, `Grown-ups only. What is ${a} × ${b}?`),
      h(
        'div',
        { class: 'nums' },
        ...answers.map((n) =>
          h('button', {
            'data-test': n === right ? 'gate-right' : 'gate-wrong',
            onpointerdown: (e: Event) => {
              e.stopPropagation();
              el.remove();
              if (n === right) onPass();
            },
          }, String(n)),
        ),
      ),
    ),
  );
  el.addEventListener('pointerdown', () => el.remove());
  overlayRoot.append(el);
}
