import { type Ctx, go } from '../core/scene';
import { session, timeLeft } from '../core/store';
import { host, load } from './host';
import { paper } from './look';
import { Play } from './play';
import { Rain } from './rain';
import { RainView } from './rain-view';
import { Turns } from './turns';
import { TurnsView } from './turns-view';
import { ShowView } from './view';

/* The endings. A and B take it in turns (see trial.ts); ?recall=A or ?recall=B picks one, in a local preview only. */
function open() {
  if (!session.active) { go('start'); return false; }
  if (timeLeft() <= 0) { go('ending'); return false; }
  return true;
}

/** After The Little Show. */
export async function recallScene(ctx: Ctx) {
  if (!open()) return;
  const [beach, house] = await Promise.all([load('art/moonbeach.webp'), load('art/hub.webp')]);
  ctx.check();
  const night = paper(beach, ['#161a55d9', '#3d2f8f8c', '#7a3f9a3d', '#3a2a7a80'], '#ffd79ad9', 90);
  host(ctx, {
    id: 'show',
    friends: true,
    buttons: { zig: 'Zig', drum: 'Drum', stick: 'Spare drumstick', cushion: 'Cushion', nib: 'Nib', play: 'Nib would like to play', watch: 'Nib would like to watch' },
    model: (kit, variant) => new Play(variant, kit),
    view: (m, p) => new ShowView(m, p, night, house),
  });
}

/** After Share. */
export async function recallShareScene(ctx: Ctx) {
  if (!open()) return;
  const [hill, house] = await Promise.all([load('art/hill.webp'), load('art/hub.webp')]);
  ctx.check();
  const evening = paper(hill, ['#3b2f8ccc', '#8a4f9a7a', '#ff9a6b40', '#4a3a7a66'], '#ffe0a6c0', 34);
  host(ctx, {
    id: 'share',
    friends: true,
    buttons: { zig: 'Zig', cart: 'Pushcart', drum: 'Drum', nib: 'Nib' },
    slides: ['drum', 'cart'],
    model: (kit, variant) => new Turns(variant, kit),
    view: (m, p) => new TurnsView(m, p, evening, house),
  });
}

/** Some other day. */
export async function recallLaterScene(ctx: Ctx) {
  if (!open()) return;
  const lane = await load('art/lane.webp');
  ctx.check();
  const wet = paper(lane, ['#4a6488d0', '#6c88a896', '#7f9db07a', '#48647e96'], '#dff0ff50', 0);
  const dry = paper(lane, ['#ffffff00', '#fff2c022', '#ffffff00'], '#fff3c070', 0);
  host(ctx, {
    id: 'later',
    buttons: { pool: 'Small puddle', dot: 'Dot’s leaf', puddle: 'Big puddle', nib: 'Nib' },
    model: (kit) => new Rain(kit),
    view: (m, p) => new RainView(m, p, wet, dry),
  });
}
