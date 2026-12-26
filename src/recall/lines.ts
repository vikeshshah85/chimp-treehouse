import { LINES, type Voice } from '../content/lines';

/**
 * Every line for the trial endings, all under `ls.rc.`. tools/gen-voice.mjs reads this file too, so a
 * changed line counts as unrecorded there. Nib borrows the small, quick voice (v2). The `ls.` start
 * also keeps a caption up long enough to read on a tablet that has no voice.
 */
export const lines: Record<string, [Voice, string]> = {
  // The Little Show
  'ls.rc.solo': ['zig', 'Time for my *big* drum solo!'],
  'ls.rc.plan.watch': ['zig', 'I *know*! You can sit and watch.'],
  'ls.rc.plan.play': ['zig', 'I *know*! You can drum with me.'],
  'ls.rc.oops': ['zig', '*Oops*! I didn’t ask.'],
  'ls.rc.ask': ['zig', 'Nib, what would you *like*?'],
  'ls.rc.muddle': ['zig', 'Hmm. What did I *miss*?'],
  'ls.rc.um': ['v2', 'Um… *Zig*?'],
  'ls.rc.opt.play': ['v2', '*Play* with you?'],
  'ls.rc.opt.watch': ['v2', 'Just *watch*?'],
  'ls.rc.wish.play': ['v2', 'I’d like to *play*, with you.'],
  'ls.rc.wish.watch': ['v2', 'I’d like to *watch* you.'],
  'ls.rc.miss.play': ['v2', 'I wanted to *play* with you.'],
  'ls.rc.miss.watch': ['v2', 'I’d rather just *watch*.'],
  'ls.rc.yes.play': ['v2', 'Tiny *drum* time!'],
  'ls.rc.yes.watch': ['v2', 'Ooh, *comfy*!'],
  'ls.rc.help': ['nar', 'What could we *do*?'],
  'ls.rc.lab.play': ['nar', 'Share a *stick*.'],
  'ls.rc.lab.watch': ['nar', 'Bring a *cushion*.'],
  'ls.rc.end.asked': ['nar', 'You *asked*, and Nib told you.'],
  'ls.rc.end.told': ['nar', 'Nib said, and you *listened*.'],
  'ls.rc.end.tried': ['nar', 'You tried *another* way, and Nib liked it.'],
  'ls.rc.end.play': ['nar', 'You shared, and Nib *joined in*.'],
  'ls.rc.end.watch': ['nar', 'You made Nib a place to *watch*.'],
  'ls.rc.end.yes': ['nar', 'You *asked*, and Nib said yes.'],
  'ls.rc.end.plan': ['nar', 'That was just what Nib *wanted*.'],
  'ls.rc.end.listened': ['nar', 'Nib said, and Zig *listened*.'],
  'ls.rc.end.help': ['nar', 'Zig *asked* Nib, and listened.'],
  'ls.rc.home': ['zig', 'Play us *home*!'],
  // Share
  'ls.rc.sh.first': ['zig', '*My* turn on the drum!'],
  'ls.rc.sh.plan.again': ['zig', 'I *waited* for that. So I’ll go again!'],
  'ls.rc.sh.plan.fair': ['zig', 'I’ve had my turn. *Nib* next!'],
  'ls.rc.sh.oops': ['zig', '*Oops*!'],
  'ls.rc.sh.please': ['v2', 'My *turn*, please?'],
  'ls.rc.sh.lab': ['nar', 'Push the *cart* over.'],
  'ls.rc.sh.yours': ['zig', 'Your *turn*, Nib!'],
  'ls.rc.sh.mine': ['zig', 'Is it *my* turn yet?'],
  'ls.rc.sh.both': ['v2', 'Now *both* of us!'],
  'ls.rc.sh.end.both': ['nar', 'You played, you waited, and you *passed it on*.'],
  'ls.rc.sh.end.one': ['nar', 'You *passed it on*, and everybody had a turn.'],
  'ls.rc.sh.end.none': ['nar', 'Zig and Nib took *turns*.'],
  // The later visit. Nib only ever says how the rain feels.
  'ls.rc.rain.cold': ['v2', 'Brrr! It’s *cold*.'],
  'ls.rc.rain.splash': ['v2', 'Splish, *splash*!'],
  'ls.rc.rain.no.cold': ['v2', 'Eek! Too *wet*!'],
  'ls.rc.rain.no.splash': ['v2', 'But I *like* the rain!'],
  // The home card, only when somebody opens it in the treehouse
  'ls.rc.card.share.1': ['nar', 'Have your *turn*.'],
  'ls.rc.card.share.2': ['nar', 'See who is *waiting*.'],
  'ls.rc.card.share.3': ['nar', 'Then *pass it on*.'],
};
Object.assign(LINES, lines);
export const lineId = (id: string) => `ls.rc.${id}`;
export const voiceOf = (id: string): Voice | '' => lines[lineId(id)]?.[0] ?? '';
