import { h } from './dom';

export const W = 1280;
export const H = 800;

export const stage = h('div', { id: 'stage' });
export const sceneRoot = h('div', { id: 'scene' });
export const overlayRoot = h('div', { id: 'overlay' });
stage.append(sceneRoot, overlayRoot);

let scale = 1;
let offX = 0;
let offY = 0;

export function fitStage() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  scale = Math.min(vw / W, vh / H);
  offX = (vw - W * scale) / 2;
  offY = (vh - H * scale) / 2;
  stage.style.transform = `translate(${offX}px, ${offY}px) scale(${scale})`;
  document.body.classList.toggle('portrait', vh > vw * 1.05);
}

/** Convert a pointer event position into stage coordinates. */
export function toStage(e: { clientX: number; clientY: number }) {
  return { x: (e.clientX - offX) / scale, y: (e.clientY - offY) / scale };
}

export function mountStage(app: HTMLElement) {
  app.append(
    stage,
    h('div', { id: 'rotate' }, h('div', { class: 'rotate-icon' }, '↻'), h('div', null, 'Turn the tablet sideways')),
  );
  fitStage();
  window.addEventListener('resize', fitStage);
  window.addEventListener('orientationchange', () => setTimeout(fitStage, 200));
  // Stop the browser from scrolling, zooming or showing menus while children play.
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('dblclick', (e) => e.preventDefault());
}

/**
 * Full screen and landscape. A browser only allows full screen straight after a tap, and for a
 * finger the tap counts when the finger lifts, not when it lands (a mouse counts on the press).
 * So the game asks at once (enough for a mouse, or a finger that tapped a moment before), and
 * again when the finger lifts, and keeps asking on each lift until it has worked once. After that
 * it leaves it alone: a grown-up who leaves full screen on purpose is not pulled back in.
 */
let wantFull = false;
let asking = false;
export function goFullscreen() {
  wantFull = true;
  void enterFullscreen();
}
document.addEventListener(
  'pointerup',
  () => {
    if (wantFull) void enterFullscreen();
  },
  true,
);

async function enterFullscreen() {
  if (asking) return;
  asking = true;
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    wantFull = false;
    await (screen.orientation as any)?.lock?.('landscape');
  } catch {
    /* not allowed yet (it is asked again when the finger lifts), or not supported: the game still works */
  } finally {
    asking = false;
  }
  try {
    await (navigator as any).wakeLock?.request?.('screen');
  } catch {
    /* ignore */
  }
}
