// Pictures of the acting at normal speed. Several ways through play side by side, one contact sheet each.
//   node tools/recall-look.mjs [part of a name ...]
import { only, open, sheet, snapper } from './recall-lib.mjs';

const { browser, player, problems, close } = await open();
const phone = { viewport: { width: 844, height: 390 } };
const routes = {
  'show-watch': ['?recall=A&visit=1#recall', async (p, s) => {
    await p.wait(2300); await s('wish = watch'); await p.tap('nib'); await p.wait(700); await s('thoughts');
    await p.tap('watch'); await p.wait(900); await s('answer'); await p.tap('cushion'); await p.phase('jam');
    for (const i of ['drum', 'nib', 'drum']) { await p.tap(i); await p.wait(330); } await s('jam: watch');
    await p.phase('thanks'); await p.wait(850); await s('thanks'); await p.phase('beats'); await p.wait(1500); await s('beats: waiting');
    for (const i of ['left', 'right', 'left']) { await p.tap(i); await p.wait(230); } await s('beats');
    await p.phase('land'); await p.wait(450); await s('land'); await p.phase('rest'); await p.wait(250); await s('rest');
  }],
  'show-B': ['?recall=B&visit=0#recall-solo', async (p, s) => {
    await p.wait(1900); await p.tap('zig'); await p.wait(250); await s('stopped mid step'); await p.phase('answer');
    await p.wait(400); await s('listening, wrong thing in hand'); await p.wait(900); await s('puzzled look at it'); await p.wait(900); await s('looks at you');
    await p.phase('join'); await p.wait(300); await s('join');
  }],
  'show-phone': ['?recall=B&visit=2#recall', async (p, s) => {
    await p.wait(4600); await s('phone: a good plan, thoughts'); await p.tap('watch'); await p.wait(1200); await s('phone: suits Nib');
    await p.phase('beats'); await p.wait(1600); await s('phone: beats');
  }, phone],
};
Object.assign(routes, {
  'share-A': ['?recall=A&visit=0#recall-share', async (p, s) => {
    await p.wait(1500); await p.tap('drum'); await p.wait(120); await s('first: Zig’s turn');
    await p.phase('pause'); await p.wait(900); await s('pause: over, isn’t it?'); await p.wait(1100); await s('pause: Nib waits');
    for (let i = 0; i < 4; i++) { await p.tap('drum'); await p.wait(250); } await p.wait(900); await s('extra goes: weary');
    await p.tap('zig'); await p.wait(300); await s('stopped'); await p.wait(1200); await s('ask');
    await p.tap('cart'); await p.wait(330); await s('roll'); await p.wait(620); await s('roll: up');
    await p.phase('bounce'); await p.wait(700); await p.tap('nib'); await p.wait(230); await s('bounce, high'); await p.tap('zig'); await p.wait(120); await s('knees');
    await p.phase('back'); await p.wait(1200); await s('back: waiting beautifully'); await p.tap('cart'); await p.wait(300); await s('return'); await p.phase('beats'); await p.wait(1300); await s('beats');
  }],
  'share-B': ['?recall=B&visit=0#recall-share-solo', async (p, s) => {
    await p.phase('plan'); await p.wait(700); await s('plan: again!'); await p.wait(1500); await s('plan: twirl'); await p.phase('hog'); await p.wait(700); await s('hog'); await p.wait(1700); await s('what did I miss');
  }],
  'share-B-fair': ['?recall=B&visit=1#recall-share', async (p, s) => { await p.phase('plan'); await p.wait(2300); await s('plan: fair'); }, phone],
  'later-cold': ['?recall=A&visit=0#recall-later-solo', async (p, s) => {
    await p.wait(700); await s('cold'); await p.wait(2700); await s('Dot looks at you'); await p.tap('pool'); await p.wait(420); await s('jump'); await p.phase('miss'); await p.wait(400); await s('too wet');
    await p.phase('pause'); await p.wait(500); await p.tap('dot'); await p.wait(700); await s('leaf over'); await p.phase('jam'); await p.wait(900); await p.tap('dot'); await p.wait(200); await s('under it'); await p.phase('sun'); await p.wait(950); await s('sun');
  }],
  'later-splash': ['?recall=A&visit=1#recall-later', async (p, s) => {
    await p.wait(2000); await s('splash, mirrored'); await p.tap('dot'); await p.phase('miss'); await p.wait(500); await s('but I like it'); await p.phase('pause'); await p.wait(300); await p.tap('pool');
    await p.phase('jam'); await p.wait(500); await p.tap('nib'); await p.wait(120); await p.tap('dot'); await p.wait(350); await s('both in'); await p.phase('sun'); await p.wait(2000); await s('sun');
  }, phone],
  'home': ['?recall=A&visit=1#recall', async (p, s) => {
    await p.page.evaluate(() => window.__game.go('hub')); await p.wait(1200); await s('treehouse, duo');
    await p.page.evaluate(() => { const g = window.__game; g.save.recall.groups.both.from = 5; g.save.recall.groups.p1 = { ...g.save.recall.groups.both }; g.go('hub'); }); await p.wait(1500); await s('treehouse, another day');
    await p.page.evaluate(() => { const g = window.__game; g.save.chooser = 1; g.go('hub'); }); await p.wait(1500); await s('treehouse, the other child chooses');
    await p.page.evaluate(() => { const g = window.__game; g.session.players = [g.save.profiles[0]]; g.go('hub'); }); await p.wait(1500); await s('treehouse, solo');
    await p.page.evaluate(() => window.__game.go('recall-card')); await p.wait(1300); await s('home card, Show');
    await p.page.evaluate(() => { const g = window.__game; g.save.recall.groups.p1.card = 'share'; g.go('recall-card'); }); await p.wait(1300); await s('home card, Share');
  }],
});
try {
  await Promise.all(Object.entries(routes).filter(([n]) => !only.length || only.some((o) => n.includes(o))).map(async ([name, [url, run, opts]]) => {
    const p = await player(name, url, opts), shots = [], snap = snapper(p, shots);
    try { await run(p, snap); } catch (e) {
      problems.push(`${name}: ${e.message.split('\n')[0]} at ${JSON.stringify(await p.state().catch(() => null))} ${await p.error().catch(() => '')}`);
      await snap('STUCK').catch(() => {});
    }
    await sheet(browser, `recall-look-${name}.jpg`, shots);
    await p.context.close();
  }));
} finally { await close(); }
console.log(problems.length ? `PROBLEMS\n${problems.join('\n')}` : 'no problems');
