/**
 * The smile mirror: the tablet's front camera shown back to the child, like a mirror.
 * Nothing is recorded, kept or sent: the picture goes from the camera to the screen and nowhere else.
 */
const want: MediaStreamConstraints = { video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false };

/** Ask for the camera (only ever called from the grown-ups' corner), then let it go again. */
export async function enableCamera(): Promise<boolean> {
  try {
    const s = await navigator.mediaDevices.getUserMedia(want);
    s.getTracks().forEach((t) => t.stop());
    return true;
  } catch {
    return false;
  }
}

/** Open the mirror. Returns null if the camera cannot be used; the caller then carries on without it. */
export async function openMirror(): Promise<{ el: HTMLVideoElement; close: () => void } | null> {
  try {
    const s = await navigator.mediaDevices.getUserMedia(want);
    const el = document.createElement('video');
    el.muted = true;
    el.playsInline = true;
    el.srcObject = s;
    await el.play().catch(() => {});
    return {
      el,
      close: () => {
        s.getTracks().forEach((t) => t.stop());
        el.srcObject = null;
      },
    };
  } catch {
    return null;
  }
}
