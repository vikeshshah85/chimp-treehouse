import type { Voice } from '../../content/lines';

/** The Moon Buggy: every spoken line. Same house rules as src/content/lines.ts. */
export const lines: Record<string, [Voice, string]> = {
  'i.buggy': ['nar', 'Moon Beach. A little *buggy* to ride in.'],
  // what Zig and Dot remember, said on the island next time
  'i.turns': ['zig', 'We take *turns* now. Hop, hop, hop!'],
  'i.seat': ['dot', 'We made another *seat*. It fell off!'],

  'mb.look': ['nar', 'Look! A little moon *buggy*.'],
  'mb.zig': ['zig', 'A buggy! I want to *drive*!'],
  'mb.dot': ['dot', 'No! *I* want to drive!'],
  'mb.last.turns': ['dot', 'Last time we took *turns*. But I want to go first!'],
  'mb.last.seat': ['zig', 'Our other seat fell *off*. So this one is mine!'],
  'mb.one': ['nar', 'Oh dear! There is only *one* seat.'],

  'mb.care.zig': ['nar', 'This is *Zig*. Tap the ear to listen.'],
  'mb.care.dot': ['nar', 'This is *Dot*. Tap the ear to listen.'],
  'mb.feel.zig': ['zig', "I found it first. Now I'm *cross*."],
  'mb.feel.dot': ['dot', "I waited and waited. Now I'm *sad*."],
  'mb.hug': ['nar', 'Hold on tight. Give a big *hug*.'],
  'mb.ok': ['nar', 'One is cross. One is sad. All feelings are *OK*.'],
  'mb.see.zig': ['zig', 'Oh. You waited a long *time*.'],
  'mb.see.dot': ['dot', 'Oh. You found it *first*.'],
  'mb.swap': ['nar', '*Swap*! Now look after your new friend.'],
  'mb.cheer': ['nar', 'While you wait, tap your friend to *cheer*!'],

  'mb.c.pull': ['nar', '*Pull* harder.'],
  'mb.c.turns': ['nar', 'Take *turns*.'],
  'mb.c.seat': ['nar', 'Make another *seat*.'],
  'mb.pull.1': ['nar', 'The wheel came *off*.'],
  'mb.pull.2': ['nar', 'Now *nobody* can drive.'],

  'mb.first.zig': ['zig', "You go *first*. Then it's my turn."],
  'mb.first.dot': ['dot', "You go *first*. Then it's my turn."],
  'mb.hop': ['nar', 'Tap the button to make the buggy *hop*!'],
  'mb.yours.zig': ['zig', 'Your *turn*!'],
  'mb.yours.dot': ['dot', 'Your *turn*!'],

  'mb.idea.zig': ['zig', "Let's make a seat for *you*!"],
  'mb.idea.dot': ['dot', "Let's make a seat for *you*!"],
  'mb.idea.say': ['nar', 'Now you say it. A seat for *you*!'],
  'mb.build': ['nar', 'Tap, tap, tap! Help to *build* the seat.'],
  'mb.upside': ['zig', "Oops! It's upside *down*!"],
  'mb.flip': ['nar', 'Tap the *seat* to turn it over.'],
  'mb.wobbly': ['dot', "It's wobbly. I *love* it!"],

  'mb.hill': ['nar', 'A big hill! The buggy is *stuck*.'],
  'mb.hill2': ['nar', 'One holds. One *pushes*.'],
  'mb.hold': ['nar', 'Press the hand, and keep *holding*.'],
  'mb.push': ['nar', 'Tap the arrow to *push*!'],
  'mb.both': ['nar', 'Hold and push. Do it *together*!'],
  'mb.hold.zig': ['zig', "I'll *hold* the ramp. You push!"],
  'mb.hold.dot': ['dot', "I'll *hold* the ramp. You push!"],
  'mb.top': ['nar', 'You got it up the hill *together*!'],
  'mb.leap': ['nar', 'Everybody on! Tap the buggy to *jump*!'],
  'mb.whee.zig': ['zig', '*Wheeeee*!'],
  'mb.whee.dot': ['dot', 'My tummy feels *funny*!'],

  'mb.end.turns': ['dot', 'That was fun. Thank you for *sharing*!'],
  'mb.end.seat': ['zig', 'Is that seat on my *head*?'],
  'mb.done.turns': ['nar', 'You listened, and you helped them take *turns*.'],
  'mb.done.seat': ['nar', 'You listened, and you helped them make another *seat*.'],

  'ms.buggy.2': ['nar', '*Listen* to each other.'],
  'ms.buggy.3': ['nar', 'Then find a way to *share*.'],

  'name.Zig': ['nar', 'Zig'],
  'name.Dot': ['nar', 'Dot'],
};

/** Shown small on the "Try it at home" card for the grown-up; never spoken. */
export const shown: Record<string, string> = {
  'mission.buggy': 'Both want the same thing? Listen to each other, then find a way to share.',
};
