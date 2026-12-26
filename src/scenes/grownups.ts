import { HAIR_STYLES, HAIRS, KidPuppet, SKINS, TOPS } from '../chars/kid';
import { h } from '../core/dom';
import { HAPPY, happyFile, MAX_PHOTOS, squarePhoto } from '../content/happy';
import { enableCamera } from '../core/camera';
import { enableMic, startRecording } from '../core/mic';
import { go, type Ctx } from '../core/scene';
import { delBlob, getBlob, type KidLook, persist, type Profile, putBlob, resetAll, save, session } from '../core/store';
import { BUILD } from '../core/update';
import { playShow } from '../show/replay';

const FEEL: Record<string, string> = { happy: 'Happy', sad: 'Sad', cross: 'Cross', worried: 'Worried', excited: 'Excited', tired: 'Tired' };
const PLAN: Record<string, string> = { outside: 'Play outside', book: 'Read a book', build: 'Build something', draw: 'Draw a picture', cuddle: 'Have a hug', hug: 'Have a hug', help: 'Help a grown-up' };
const HABIT: Record<string, string> = { sorry: 'Said sorry', kind: 'Was kind', no: 'Accepted "no"', share: 'Shared or took turns', try: 'Tried something new', job: 'Did a job straight away', ask: 'Asked for help', manners: 'Said please and thank you', feel: 'Told someone how they felt', smile: 'Found their smile', other: 'Looked after their chimp' };
const day = (t: number) => new Date(t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

/** The grown-ups' corner: set-up, play time, "I spotted...", feelings log and the words to use at home. */
export async function grownupsScene(ctx: Ctx) {
  const first = !save.setup;
  const page = h('div', { class: 'gu' });
  ctx.root.append(page);
  let recorder: (() => Promise<Blob | null>) | null = null;
  let confirmReset = false;
  let confirmDelete = false;
  let micNote = '';
  let camNote = '';
  // photos a grown-up has added are kept on the tablet; these are their addresses while this page is open
  const photoUrls = new Map<string, string>();
  ctx.onEnd(() => photoUrls.forEach((u) => URL.revokeObjectURL(u)));
  const showPhoto = (key: string) => {
    if (!photoUrls.has(key)) {
      photoUrls.set(key, '');
      void getBlob(key).then((b) => {
        if (b && ctx.alive) {
          photoUrls.set(key, URL.createObjectURL(b));
          render();
        }
      });
    }
    return photoUrls.get(key) ?? '';
  };

  /** One child's happy things: built-in pictures to switch on or off, and up to five photos of their own. */
  const happyRow = (p: Profile) => {
    const mine = (p.happy ??= { off: [], photos: [] });
    const pick = h('input', { type: 'file', accept: 'image/*', style: { display: 'none' }, 'data-test': `photo-${p.id}` }) as HTMLInputElement;
    pick.addEventListener('change', async () => {
      const file = pick.files?.[0];
      if (!file) return;
      const small = await squarePhoto(file);
      if (!small || mine.photos.length >= MAX_PHOTOS) return;
      const key = `happy-${p.id}-${Date.now()}`;
      await putBlob(key, small);
      mine.photos.push(key);
      persist();
      render();
    });
    return h(
      'div',
      { class: 'row', 'data-test': `happy-${p.id}` },
      h('label', null, p.name),
      ...HAPPY.map((t) => {
        const on = !mine.off.includes(t.id);
        return h('button', { class: `tile ${on ? 'on' : ''}`, title: t.label, 'aria-label': t.label, 'data-test': `happy-${p.id}-${t.id}`, onclick: () => { mine.off = on ? [...mine.off, t.id] : mine.off.filter((x) => x !== t.id); persist(); render(); } }, h('img', { src: happyFile(t.id), alt: t.label }));
      }),
      ...mine.photos.map((key) =>
        h('button', { class: 'tile photo', title: 'Remove this photo', 'aria-label': 'Remove this photo', onclick: () => { mine.photos = mine.photos.filter((k) => k !== key); void delBlob(key); persist(); render(); } }, showPhoto(key) ? h('img', { src: showPhoto(key), alt: 'Your photo' }) : null),
      ),
      mine.photos.length < MAX_PHOTOS ? h('button', { class: 'b', onclick: () => pick.click() }, 'Add a photo') : null,
      pick,
    );
  };

  const btn = (label: string, on: boolean, fn: () => void, cls = '') =>
    h('button', { class: `b ${on ? 'on' : ''} ${cls}`, onclick: () => { fn(); render(); } }, label);

  const swatches = (values: string[], current: string, set: (v: string) => void) =>
    values.map((v) => {
      const s = h('button', { class: `sw ${v === current ? 'on' : ''}`, onclick: () => { set(v); persist(); render(); } });
      s.style.background = v;
      return s;
    });

  const childSetup = (p: Profile) => {
    const preview = new KidPuppet(p.kid, 90);
    preview.el.style.position = 'relative';
    preview.el.style.flex = `0 0 ${preview.el.style.width}`;
    const drawn = p.kid.pic === 'drawn';
    const pics: [KidLook['pic'], string][] = [['a', 'Picture A'], ['b', 'Picture B'], ['drawn', 'Simple drawing']];
    const name = h('input', { type: 'text', value: p.name, maxlength: '14', 'data-test': `name-${p.id}` }) as HTMLInputElement;
    name.addEventListener('input', () => { p.name = name.value.trim() || (p.id === 'p1' ? 'Player 1' : 'Player 2'); persist(); });
    const chimpName = h('input', { type: 'text', value: p.chimp.name, maxlength: '16' }) as HTMLInputElement;
    chimpName.addEventListener('input', () => { p.chimp.name = chimpName.value.trim() || 'Bongo'; persist(); });
    return h(
      'div',
      { class: 'row', style: { alignItems: 'flex-start', gap: '26px' } },
      preview.el,
      h(
        'div',
        null,
        h('div', { class: 'row' }, h('label', null, 'Child’s name'), name),
        h('div', { class: 'row' }, h('label', null, 'Picture'), ...pics.map(([id, label]) => btn(label, p.kid.pic === id, () => { p.kid.pic = id; persist(); }))),
        drawn ? h('div', { class: 'row' }, h('label', null, 'Skin'), ...swatches(SKINS, p.kid.skin, (v) => (p.kid.skin = v))) : null,
        drawn ? h('div', { class: 'row' }, h('label', null, 'Hair colour'), ...swatches(HAIRS, p.kid.hair, (v) => (p.kid.hair = v))) : null,
        drawn ? h('div', { class: 'row' }, h('label', null, 'Hair'), ...HAIR_STYLES.map((s) => btn(s, p.kid.style === s, () => { p.kid.style = s; persist(); }))) : null,
        drawn ? h('div', { class: 'row' }, h('label', null, 'Top'), ...swatches(TOPS, p.kid.top, (v) => (p.kid.top = v))) : null,
        h('div', { class: 'row' }, h('label', null, 'Chimp’s name'), chimpName, h('span', { class: 'note' }, 'Children choose this in the game; change it here if they want their own.')),
      ),
    );
  };

  const spotRow = (p: Profile) =>
    h(
      'div',
      { class: 'row' },
      h('label', null, p.name),
      ...Object.entries(HABIT).map(([id, label]) =>
        btn(label, false, () => {
          p.spotted.push({ t: Date.now(), habit: id, shown: false });
          if (p.spotted.length > 100) p.spotted.shift();
          persist();
        }),
      ),
      btn(recorder ? 'Stop recording' : 'Add a voice message', !!recorder, () => {
        const last = [...p.spotted].reverse().find((s) => !s.shown);
        if (!last) return;
        if (!recorder) {
          void startRecording().then((stop) => { recorder = stop; render(); });
        } else {
          const stop = recorder;
          recorder = null;
          void stop().then(async (blob) => {
            if (blob) {
              last.clip = `spot-${last.t}`;
              await putBlob(last.clip, blob);
              persist();
              render();
            }
          });
        }
      }),
      h('span', { class: 'note' }, (() => {
        const waiting = p.spotted.filter((s) => !s.shown);
        return waiting.length ? `Waiting to be celebrated next time: ${waiting.map((s) => HABIT[s.habit] + (s.clip ? ' (with message)' : '')).join(', ')}` : '';
      })()),
    );

  const feelTable = (p: Profile) => {
    const rows = p.feelings.slice(-10).reverse();
    return h(
      'div',
      null,
      h('b', null, p.name),
      rows.length
        ? h('table', null, ...rows.map((f) => h('tr', null, h('td', null, day(f.t)), h('td', null, FEEL[f.f] ?? f.f))))
        : h('p', { class: 'note' }, 'No check-ins yet.'),
    );
  };

  function render() {
    const y = page.scrollTop;
    const parts: (Node | null)[] = [
      h('button', { class: 'b primary close', 'data-test': 'gu-close', onclick: close }, first ? 'Save and start' : 'Done'),
      h('h1', null, 'Grown-ups’ corner'),
      h('p', { class: 'note' }, 'Everything here stays on this tablet. Nothing is sent anywhere.'),
      save.littleShow ? h('div',{'data-test':'keepsake',style:{background:'#f7e6c4',borderRadius:'24px',padding:'12px 24px'}},
        h('div',{class:'row'},
          h('b',null,save.littleShow.end==='shadow'?'Behind the sail':'Just us'),
          h('button',{class:'b on','data-test':'replay-show',onclick:()=>{
            if(save.littleShow)playShow(ctx,save.littleShow);
          }},'Watch their show'),
          h('button',{class:'b danger','data-test':'delete-show',onclick:()=>{
            if(confirmDelete){delete save.littleShow;persist();}
            confirmDelete=!confirmDelete;render();
          }},confirmDelete?'Delete this replay now':'Delete replay'),
          confirmDelete?btn('Cancel',false,()=>{confirmDelete=false;}):null),
        h('p',{class:'note'},'A silent miniature of the last finished show. The game remembers a few moves on this device and replaces them next time. No video, voices or finger positions are saved.')):null,

      h('h2', null, '1. The children'),
      ...save.profiles.map(childSetup),

      h('h2', null, '2. Play time'),
      h('div', { class: 'row' }, h('label', null, 'Minutes per session'), ...[5, 10, 15, 20, 30].map((m) => btn(String(m), save.settings.minutes === m, () => { save.settings.minutes = m; persist(); }))),
      h('p', { class: 'note' }, 'When the time is up the game says "no more today", and the children practise the "no means no" steps for real: a little grumble, stop, then choose something else to do.'),
      h('div', { class: 'row' }, h('label', null, 'After play ends'), btn('Chimps sleep until tomorrow', save.settings.lock, () => { save.settings.lock = true; persist(); }), btn('Can play again straight away', !save.settings.lock, () => { save.settings.lock = false; persist(); })),
      save.lockedUntil > Date.now() ? h('div', { class: 'row' }, h('label', null, 'Right now'), btn('Wake the chimps', false, () => { save.lockedUntil = 0; persist(); }, 'primary')) : null,
      h('div', { class: 'row' }, h('label', null, 'Shout "Stop!"'), btn(save.settings.mic ? 'Microphone on' : 'Microphone off', save.settings.mic, () => {
        if (save.settings.mic) { save.settings.mic = false; persist(); return; }
        void enableMic().then((ok) => { save.settings.mic = ok; micNote = ok ? '' : 'The microphone is blocked. Allow it in the browser settings and try again.'; persist(); render(); });
      }), h('span', { class: 'note' }, micNote || 'With the microphone on, shouting "Stop!" works as well as tapping the hand.')),
      h('div', { class: 'row' }, h('label', null, 'Mirror'), btn(save.settings.mirror ? 'Camera on' : 'Camera off', save.settings.mirror, () => {
        if (save.settings.mirror) { save.settings.mirror = false; persist(); return; }
        void enableCamera().then((ok) => { save.settings.mirror = ok; camNote = ok ? '' : 'The camera is blocked. Allow it in the browser settings and try again.'; persist(); render(); });
      }, '', ), h('span', { class: 'note' }, camNote || 'With the camera on, the children see themselves in a mirror for a few seconds: when they smile in the Sunny Window, and when they do Stop, Hug, Choose for real (after the story, and on the poster upstairs). With it off, they see their chimp do it instead. Nothing is recorded, kept or sent. Prop the tablet up so it can see them.')),
      h('div', { class: 'row' }, h('label', null, 'Snow Party'), h('button', { class: `b ${save.settings.snow ? 'on' : ''}`, 'data-test': 'snow-switch', onclick: () => { save.settings.snow = !save.settings.snow; persist(); render(); } }, save.settings.snow ? 'On' : 'Off'), h('span', { class: 'note' }, 'The wrapped present on the island (take the boat from the treehouse): about three minutes on feeling sad about a present and still saying thank you. It stays until you turn it off here. If a child asks where it went, “the party is over” is enough.')),
      h('div', { class: 'row' }, h('label', null, 'Music'), btn(save.settings.music ? 'On' : 'Off', save.settings.music, () => { save.settings.music = !save.settings.music; persist(); })),

      h('h2', null, '3. I spotted…'),
      h('p', null, 'When you see a child use a habit in real life, tap it here. Next time they play, their chimp celebrates it and a flower grows by the treehouse. There are no points or prizes: the reward is that you noticed.'),
      ...save.profiles.map(spotRow),

      h('h2', null, '4. The words to use at home'),
      h('p', null, 'The game only rehearses the habits. They stick when the same few words turn up in real moments, said kindly and when everyone is calm enough to hear them.'),
      h('table', null,
        h('tr', null, h('th', null, 'When'), h('th', null, 'Say')),
        h('tr', null, h('td', null, 'A big feeling is building'), h('td', null, '“Is that you, or is that your chimp?”')),
        h('tr', null, h('td', null, 'The chimp has taken over'), h('td', null, '“Stop. Does your chimp need a hug?” then “Now you choose.”')),
        h('tr', null, h('td', null, 'They have upset someone'), h('td', null, '“Stop. Sorry. Put it right.”')),
        h('tr', null, h('td', null, 'Someone needs help'), h('td', null, '“Look. Ask: can I help? Then help.”')),
        h('tr', null, h('td', null, 'Two want the same thing'), h('td', null, '“Who was here first? You go first, then me.” And when a go is done: “Your turn!”')),
        h('tr', null, h('td', null, 'Something new feels scary'), h('td', null, '“Just a little try. I’ll come with you.” And afterwards, whatever they thought of it: “Now you know.”')),
        h('tr', null, h('td', null, 'Something is too hard'), h('td', null, '“Have a try. Then ask: can you help me, please?”')),
        h('tr', null, h('td', null, 'They want something'), h('td', null, '“What are the words?” (“Please can I have one?” and then “Thank you.”)')),
        h('tr', null, h('td', null, 'A big feeling is stuck inside'), h('td', null, '“Can you tell me about it?” Listen first; then say what you heard (“you felt left out”).')),
        h('tr', null, h('td', null, 'A grumpy mood'), h('td', null, '“What’s one thing you like?” (not “smile!”)')),
        h('tr', null, h('td', null, 'A job has to be done'), h('td', null, '“First the job, then the fun.”')),
        h('tr', null, h('td', null, 'You have said no'), h('td', null, '“A little grumble… now stop. No means no. What’s your new plan?”')),
      ),
      h('p', null, 'Three things that help: talk about your own chimp (“my chimp got cross in the traffic”); never let the chimp be an excuse (“it’s your chimp, so it’s yours to look after”); and keep the tablet out of real meltdowns. Use a real hug then, and the game later.'),

      h('p', null, 'For taking turns, two things from the game work at home: a turn hat (any hat: whoever wears it has the turn, and passes it on when their go is done) and a sand timer, so the wait can be seen. When two play together, the hat in the treehouse shows whose turn it is to choose the place. Other children will not always share back; that is a moment for Stop, Hug, Choose too.'),

      h('p', null, 'For new things (a new food, the big slide, joining in): ask for a little try, not for liking it, and take “not for me” as a good answer. Praise the try, not the result. Try it together, one new thing at a time. A wobble is how we learn, so the next words are “try again”.'),

      h('p', null, 'For jobs (tidying, getting dressed, teeth): say “First …, then …”, and keep the “then” true. Start the job with them, and name the good feeling afterwards (“that was quick, wasn’t it?”). Please do not make this game the “then”: it should not become the prize for doing chores.'),

      h('p', null, 'For asking for help: answer the asking warmly even when you are busy (“yes, in one minute”), help a little and not with all of it, and let them hear you ask for help too. A child can also ask you to help with their chimp: “my chimp is really cross, can you help me?”'),

      h('p', null, 'For please and thank you: say them to the children too; a quiet “what are the words?” works better than refusing; and notice a thank you said to somebody outside the family. If you count thank-yous for a day as a game, count them together, never one child against the other.'),

      h('p', null, 'For talking about feelings: make a regular time to ask (“how did your chimp feel today?”), listen before fixing, and expect to hear about the same thing more than once. Drawing it first can make it easier to say. Telling does not have to fix the problem; in the game the balloon stays lost and the chimp still feels a bit better.'),

      h('p', null, 'For smiling: this one is for a grumpy mood, never for real sadness. When they are sad, listen and give it time. For grumpy, help them think of something they like; the smile follows by itself. Making a happiness list together helps (see “Happy things” below).'),

      h('h2', null, '5. How their chimps have been feeling'),
      h('div', { class: 'row', style: { alignItems: 'flex-start', gap: '60px' } }, ...save.profiles.map(feelTable)),

      h('h2', null, '6. Their new plans'),
      h('p', { class: 'note' }, 'What each child chose to do after the last few sessions.'),
      ...save.profiles.map((p) => h('p', null, h('b', null, `${p.name}: `), p.plans.slice(-5).reverse().map((pl) => `${PLAN[pl.plan] ?? pl.plan} (${day(pl.t)})`).join(', ') || 'Nothing yet.')),

      h('h2', null, '7. Happy things'),
      h('p', null, 'In the Sunny Window a grumpy chimp thinks of five things it likes. Tap a picture to switch it off for a child who does not care for it. You can also add up to five photos for each child of things they really love (a toy, a book, a pet, a person, a place): those are used first. Photos stay on this tablet and are never sent anywhere. Tap a photo to remove it.'),
      ...save.profiles.map(happyRow),

      h('h2', null, '8. About'),
      h('p', null, `Version: ${BUILD}. The game updates itself when the tablet is online and on the start screen.`),
      h('p', { class: 'note' }, 'Chimp Treehouse is a private family game inspired by the ideas in “My Hidden Chimp” by Prof Steve Peters. It is not made or endorsed by the author or publisher. Picture icons: Twemoji (CC-BY 4.0).'),
      h('div', { class: 'row' }, btn(confirmReset ? 'Tap again to erase everything' : 'Start again from scratch', false, () => {
        if (!confirmReset) { confirmReset = true; return; }
        resetAll();
        confirmReset = false;
        go('start');
      }, 'danger')),
    ];
    page.replaceChildren(...parts.filter((n): n is Node => !!n));
    page.scrollTop = y;
  }

  function close() {
    save.setup = true;
    persist();
    go(session.active ? 'hub' : 'start');
  }

  render();
}
