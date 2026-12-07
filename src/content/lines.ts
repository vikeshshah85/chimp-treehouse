/**
 * Every spoken line in the game. Original wording.
 * [voice, text]. *word* marks the one key word shown big in the caption.
 * Voices: nar = narrator, chimp = the player's chimp, friend = the other chimp,
 * keeper = Nana Owl, v1/v2/v3 = villagers.
 *
 * House rules (see the early-years design skill): one instruction per line, about 12 words
 * or fewer, one key word, the same word for the same thing everywhere ("hug", "tap").
 * Characters use contractions; the narrator uses full words, which are easier to sound out.
 * The one line with three key words is meet.7, which names the three steps.
 */
export type Voice = 'nar' | 'chimp' | 'friend' | 'keeper' | 'v1' | 'v2' | 'v3';

export const LINES: Record<string, [Voice, string]> = {
  // ----- start -----
  'who.ask': ['nar', 'Who is *playing* today?'],
  'locked': ['nar', 'Shh. The chimps are *asleep*. See you tomorrow!'],

  // ----- meet your chimp -----
  'meet.1': ['nar', 'Shh. Something is *hiding*. Can you find it?'],
  'meet.2': ['nar', 'Peekaboo! It is a *chimp*!'],
  'meet.3': ['nar', 'Everybody has a *chimp* in their head. Even grown-ups!'],
  'meet.4': ['nar', 'The blue part is *you*. You think and you choose.'],
  'meet.5': ['nar', 'The red part is your *chimp*.'],
  'meet.5b': ['nar', 'It has big feelings. And it is very, very *fast*.'],
  'meet.want': ['chimp', 'I want it! I want it *NOW*!'],
  'meet.6': ['nar', 'All feelings are *OK*.'],
  'meet.6b': ['nar', 'But when your chimp takes over, it is no *fun*.'],
  'meet.7': ['nar', 'You can help your chimp. *Stop*. *Hug*. *Choose*.'],
  'meet.fur': ['nar', 'Now make *your* chimp. Pick a colour.'],
  'meet.costume': ['nar', 'Does your chimp want to *dress* up?'],
  'meet.name': ['nar', 'What is your chimp called? Pick a *name*.'],
  'meet.hello': ['chimp', "Hello! I'm your *chimp*. Let's play!"],

  // ----- chimp names -----
  'name.Bongo': ['nar', 'Bongo'], 'name.Pip': ['nar', 'Pip'], 'name.Zuzu': ['nar', 'Zuzu'], 'name.Momo': ['nar', 'Momo'],
  'name.Bobo': ['nar', 'Bobo'], 'name.Kiki': ['nar', 'Kiki'], 'name.Jojo': ['nar', 'Jojo'], 'name.Noodle': ['nar', 'Noodle'],
  'name.Banjo': ['nar', 'Banjo'], 'name.Coco': ['nar', 'Coco'], 'name.Pickle': ['nar', 'Pickle'], 'name.Wobble': ['nar', 'Wobble'],

  // ----- feelings check-in -----
  'check.ask': ['nar', 'How is your chimp *feeling* today? Tap a face.'],
  'check.happy': ['nar', 'Happy'], 'check.sad': ['nar', 'Sad'], 'check.cross': ['nar', 'Cross'],
  'check.worried': ['nar', 'Worried'], 'check.excited': ['nar', 'Excited'], 'check.tired': ['nar', 'Tired'],
  'check.r.happy': ['nar', 'Your chimp feels *happy*. Lovely!'],
  'check.r.sad': ['nar', 'Your chimp feels *sad*. That is OK. A hug can help.'],
  'check.r.cross': ['nar', 'Your chimp feels *cross*. That is OK. We can help.'],
  'check.r.worried': ['nar', 'Your chimp feels *worried*. That is OK. You can tell a grown-up.'],
  'check.r.excited': ['nar', 'Your chimp feels *excited*. Here we go!'],
  'check.r.tired': ['nar', 'Your chimp feels *tired*. We will play gently.'],
  'check.r.both': ['nar', 'Thank you for telling me. All feelings are *OK*.'],

  // ----- treehouse -----
  'hub.welcome': ['nar', 'Welcome to the *treehouse*! Where shall we play?'],
  'hub.where': ['nar', 'Where shall we *play* now?'],
  'hub.sorry': ['nar', 'Tumble Hill. Saying *sorry*.'],
  'hub.kind': ['nar', 'Helping Lane. Being *kind*.'],
  'hub.no': ['nar', 'The Biscuit Tin. When *no* means no.'],
  'hub.warn': ['nar', 'The sun is getting low. One more game, then *bed*.'],
  'spot.intro': ['nar', 'Guess what! A grown-up *saw* you looking after your chimp!'],
  'spot.sorry': ['nar', 'You said *sorry* and put it right, in real life!'],
  'spot.kind': ['nar', 'You helped someone, in real life. That is being *kind*!'],
  'spot.no': ['nar', 'You heard *no* and made a new plan, in real life!'],
  'spot.other': ['nar', 'You looked after your *chimp*, in real life!'],

  // ----- the routine -----
  'r.stop': ['nar', 'Tap the hand and say *Stop*!'],
  'r.stopped': ['nar', '*Stop!*'],
  'r.hug': ['nar', 'Now give your chimp a *hug*. Hold it tight.'],
  'r.choose': ['nar', 'Now *you* choose. What shall we do?'],
  'r.again': ['nar', 'Hmm. That did not help. Try *again*.'],
  'r.grumble': ['nar', 'Your chimp needs a little *grumble*. Tap your chimp!'],
  'r.enough': ['nar', 'That is enough grumbling. Tap the hand and say *Stop*!'],

  // ----- habit 2: saying sorry -----
  's.intro': ['nar', 'Let us build a tall tower! Tap the *blocks*.'],
  's.tall': ['friend', 'Wow! Look at our *tower*!'],
  's.mine': ['chimp', 'My turn! Mine! *MINE*!'],
  's.crash': ['nar', 'Oh no! The tower fell *down*.'],
  's.friendsad': ['friend', 'Our tower! I feel so *sad*.'],
  's.comfort': ['nar', 'Give your sad chimp a *hug*.'],
  's.notme': ['chimp', "It wasn't *me*!"],
  's.fast': ['nar', 'Whoosh! The chimp went too *fast*!'],
  's.c.hide': ['nar', 'Run and *hide*.'],
  's.c.sorry': ['nar', 'Say *sorry*.'],
  's.hide.result': ['nar', 'Hiding did not help. Its friend is still *sad*.'],
  's.hide.result2': ['nar', 'And its tummy feels *wobbly*.'],
  's.sorry': ['chimp', "I'm *sorry* I knocked your tower down."],
  's.say': ['nar', 'Now you say it. *Sorry!*'],
  's.send': ['nar', 'Tap the *heart* to send your sorry.'],
  's.accept.ask': ['nar', 'Here comes a sorry *heart* for your chimp.'],
  's.accept': ['friend', 'Thank you for saying *sorry*.'],
  's.again': ['friend', 'Will you help me build it *again*?'],
  's.right': ['nar', 'Build it again, together. Tap the *blocks*!'],
  's.better': ['chimp', 'Saying sorry made me feel *better*.'],
  's.done': ['nar', 'You said *sorry* and put it right. Your friend feels better.'],
  's.swap': ['nar', 'Now *swap*! This time the other chimp gets too excited.'],
  'mission.sorry': ['nar', 'Real-life mission. Say *sorry*, then put it right.'],

  // ----- habit 3: being kind -----
  'k.intro': ['nar', 'Look! Somebody on Helping Lane needs *help*.'],
  'k.tort': ['v1', 'Oh dear. I dropped all my *apples*.'],
  'k.chimpno': ['chimp', "I don't want to help. I want to *play*!"],
  'k.c.play': ['nar', 'Run off and *play*.'],
  'k.c.help': ['nar', 'Help the *tortoise*.'],
  'k.play.result': ['nar', 'The tortoise is still *sad*.'],
  'k.play.result2': ['nar', 'And playing alone is not much *fun*.'],
  'k.ask': ['chimp', 'Can I *help* you?'],
  'k.yes': ['v1', 'Yes please! Can you pick up my *apples*?'],
  'k.apples': ['nar', 'Tap the *apples* to put them in the basket.'],
  'k.thanks1': ['v1', "Thank you! You're so *kind*."],
  'k.hedge.see': ['nar', 'Look. The hedgehog is all alone. Tap the *ball* to share it.'],
  'k.hedge.ask': ['chimp', 'Do you want to *play* with us?'],
  'k.hedge': ['v2', 'Yes please! I love playing *catch*.'],
  'k.catch': ['nar', 'Tap the ball to *throw* it!'],
  'k.thanks2': ['v2', 'That was fun. Thank you for letting me *play*.'],
  'k.frog.see': ['nar', 'The frog feels worried about his painting. Pick something *kind* to say.'],
  'kw.1': ['chimp', 'I like your *painting*.'],
  'kw.2': ['chimp', "You're good at *trying*."],
  'kw.3': ['chimp', "You're my *friend*."],
  'k.thanks3': ['v3', 'That makes me so *happy*. Thank you!'],
  'k.duo.words': ['nar', 'Now say something *kind* to each other.'],
  'kd.1': ['chimp', "You're *fun* to play with."],
  'kd.2': ['chimp', "You're a good *helper*."],
  'kd.3': ['chimp', 'I like being with *you*.'],
  'k.feel': ['chimp', 'Being kind makes my tummy feel *warm*.'],
  'k.done': ['nar', 'You helped someone who needed it. That is being *kind*.'],
  'mission.kind': ['nar', 'Real-life mission. Ask somebody, can I *help* you?'],

  // ----- habit 8: when no means no -----
  'n.intro': ['nar', 'It is snack time in the treehouse. Tap the *biscuit*!'],
  'n.yum': ['chimp', 'Yum yum *yum*!'],
  'n.more': ['chimp', 'More! I want *another* one!'],
  'n.keeper.no': ['keeper', '*No*. No more biscuits today.'],
  'n.want': ['chimp', "But I want it NOW! It's not *fair*!"],
  'n.hug': ['nar', 'Give your chimp a *hug*. Help it hear the no.'],
  'n.accept': ['chimp', 'OK. No means *no*.'],
  'n.plan': ['nar', 'Now make a new *plan*. What shall we do instead?'],
  'n.p.ball': ['nar', 'Play *ball*.'],
  'n.p.paint': ['nar', '*Paint* a picture.'],
  'n.p.slide': ['nar', 'Go on the *slide*.'],
  'n.fun': ['chimp', 'This is *fun* too!'],
  'n.keeper.proud': ['keeper', 'Thank you for *listening* to me.'],
  'n.done': ['nar', 'You heard no, stopped, and made a new *plan*.'],
  'mission.no': ['nar', 'Real-life mission. A little grumble, then *stop*, then a new plan.'],

  // ----- the end of every session -----
  'e.sun': ['nar', 'The sun is going down. Playtime is *over* for today.'],
  'e.keeper': ['keeper', '*No* more play today, little chimps. Time for bed.'],
  'e.want': ['chimp', 'Nooo! One more *game*!'],
  'e.hug': ['nar', 'Give your chimp a *hug*.'],
  'e.accept': ['chimp', 'OK. No means *no*. I can play again another day.'],
  'e.plan': ['nar', 'What will *you* do now? Pick your new plan.'],
  'e.p.outside': ['nar', 'Play *outside*.'],
  'e.p.book': ['nar', 'Read a *book*.'],
  'e.p.build': ['nar', '*Build* something.'],
  'e.p.draw': ['nar', '*Draw* a picture.'],
  'e.p.hug': ['nar', 'Have a *hug*.'],
  'e.p.help': ['nar', '*Help* a grown-up.'],
  'e.light': ['nar', 'Tap the *light* to turn it off.'],
  'e.night': ['nar', 'Night night, chimps. See you next *time*!'],

  // ----- robot disco -----
  'd.go': ['nar', 'Robot disco! Tap your chimp to make it *dance*!'],
};
