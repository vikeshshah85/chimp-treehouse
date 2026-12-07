/**
 * Keeping the tablet on the newest version.
 *
 * The game is saved on the device so it works offline. When a new version is published the
 * device fetches it in the background, but a page that is already open keeps running the old
 * one. So: when the new version takes over, reload, but only on the start screen, never in
 * the middle of play.
 */
declare const __BUILD__: string;
export const BUILD: string = typeof __BUILD__ === 'string' ? __BUILD__ : 'dev';

let waiting = false;
let onStartScreen = () => false;

export function watchForUpdates(isOnStartScreen: () => boolean) {
  onStartScreen = isOnStartScreen;
  (window as any).__build = BUILD;
  const sw = navigator.serviceWorker;
  if (!sw) return;
  let hadOne = !!sw.controller; // false on the very first visit: nothing to update from
  sw.addEventListener('controllerchange', () => {
    if (!hadOne) {
      hadOne = true;
      return;
    }
    waiting = true;
    if (onStartScreen()) location.reload();
  });
}

/** Called each time the start screen appears: apply a waiting update, and look for a newer one. */
export function updateAtStart() {
  if (waiting) {
    location.reload();
    return;
  }
  navigator.serviceWorker?.getRegistration().then((r) => r?.update()).catch(() => {});
}
