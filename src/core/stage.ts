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

export async function goFullscreen() {
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    await (screen.orientation as any)?.lock?.('landscape');
  } catch {
    /* not supported or not allowed: the game still works */
  }
  try {
    await (navigator as any).wakeLock?.request?.('screen');
  } catch {
    /* ignore */
  }
}
