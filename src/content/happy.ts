import { getBlob, type Profile } from '../core/store';

/**
 * Happy thoughts for the Sunny Window. The built-in pictures are original drawings of things many
 * children like. A grown-up can switch any of them off for a child, and add their own photos of
 * what that child really loves; photos are kept on the tablet and nowhere else.
 */
export const HAPPY: { id: string; label: string }[] = [
  { id: 'dj', label: 'Robot music' },
  { id: 'hero', label: 'Hero mask and cape' },
  { id: 'ice', label: 'Ice castle' },
  { id: 'stage', label: 'Pop-star stage' },
  { id: 'sub', label: 'Submarine' },
  { id: 'train', label: 'Train' },
  { id: 'dress', label: 'Dress-up' },
];
export const MAX_PHOTOS = 5;
export const happyFile = (id: string) => `art/happy-${id}.webp`;

const shuffled = <T,>(list: T[]) => list.map((v) => ({ v, k: Math.random() })).sort((a, b) => a.k - b.k).map((x) => x.v);

/**
 * The pictures for one child's bubbles: their photos first, then the built-in pictures that are
 * switched on, in a new order each time. Returns picture addresses, and a function to call when done.
 */
export async function happyFor(p: Profile, n = 5): Promise<{ urls: string[]; done: () => void }> {
  const made: string[] = [];
  for (const key of (p.happy?.photos ?? []).slice(0, MAX_PHOTOS)) {
    const blob = await getBlob(key);
    if (blob) made.push(URL.createObjectURL(blob));
  }
  const off = new Set(p.happy?.off ?? []);
  const on = shuffled(HAPPY.filter((t) => !off.has(t.id)));
  const rest = shuffled(HAPPY.filter((t) => off.has(t.id)));
  // if a grown-up has switched off so many that five cannot be made, the rest fill the gaps
  const urls = [...made, ...[...on, ...rest].map((t) => happyFile(t.id))].slice(0, n);
  return { urls: shuffled(urls), done: () => made.forEach((u) => URL.revokeObjectURL(u)) };
}

/** Shrink a photo to a small square (the middle of the picture) so it is quick to show and small to keep. */
export async function squarePhoto(file: Blob, size = 512): Promise<Blob | null> {
  try {
    const bmp = await createImageBitmap(file);
    const side = Math.min(bmp.width, bmp.height);
    const c = document.createElement('canvas');
    c.width = c.height = size;
    c.getContext('2d')!.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, size, size);
    return await new Promise((res) => c.toBlob((b) => res(b), 'image/jpeg', 0.85));
  } catch {
    return null;
  }
}
