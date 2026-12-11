import { backdrop } from '../art/emoji';
import { go, type Ctx } from '../core/scene';
import { session } from '../core/store';
import { banners, homeButton, makeChimp } from '../ui/parts';
import { practice } from '../ui/practice';

/** The Stop, Hug, Choose poster upstairs: the mirror screen on its own, then back up the ladder. */
export async function practiceScene(ctx: Ctx) {
  if (!session.active) return go('start');
  const players = session.players;
  ctx.root.append(backdrop('hill'));
  banners(ctx, players);
  homeButton(ctx);
  const chimps = players.map((p, i) => makeChimp(ctx, p, players.length === 1 ? 1010 : [190, 1090][i], 760, 210));
  await practice(ctx, chimps);
  await ctx.wait(400);
  go('hub', { up: true });
}
