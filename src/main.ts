import '@fontsource/andika/latin-400.css';
import '@fontsource/andika/latin-700.css';
import './style.css';
import { go, register, sceneName } from './core/scene';
import { mountStage } from './core/stage';
import { persist, save, session } from './core/store';
import { watchForUpdates } from './core/update';
import { loadVoiceIndex } from './core/voice';
import { discoScene } from './scenes/disco';
import { feelScene } from './scenes/feel';
import { galleryScene, iconScene } from './scenes/gallery';
import { grownupsScene } from './scenes/grownups';
import { askScene } from './scenes/ask';
import { checkinScene, hubScene } from './scenes/hub';
import { islandScene } from './scenes/island';
import { jobScene } from './scenes/job';
import { kindScene } from './scenes/kind';
import { mannersScene } from './scenes/manners';
import { meetScene } from './scenes/meet';
import { practiceScene } from './scenes/practice';
import { endingScene, noScene } from './scenes/no';
import { shareScene } from './scenes/share';
import { smileScene } from './scenes/smile';
import { snowScene } from './scenes/snow';
import { sorryScene } from './scenes/sorry';
import { startScene, whoScene } from './scenes/start';
import { storyScene } from './scenes/story';
import { tryScene } from './scenes/try';
import { STORIES } from './stories';

register('start', startScene);
register('who', whoScene);
register('meet', meetScene);
register('practice', practiceScene);
register('checkin', checkinScene);
register('hub', hubScene);
register('sorry', sorryScene);
register('kind', kindScene);
register('no', noScene);
register('share', shareScene);
register('try', tryScene);
register('job', jobScene);
register('ask', askScene);
register('manners', mannersScene);
register('feel', feelScene);
register('smile', smileScene);
register('snow', snowScene);
register('island', islandScene);
for (const s of STORIES) register(`tale:${s.id}`, storyScene(s));
register('ending', endingScene);
register('disco', discoScene);
register('grownups', grownupsScene);
register('gallery', galleryScene);
register('icon', iconScene);

mountStage(document.getElementById('app')!);
// A pop-in plays once. Without this it would play again every time a wiggle ends, and a card
// that has just been read aloud would shrink to nothing for a moment, where a tap misses it.
for (const type of ['animationend', 'animationcancel'] as const)
  document.addEventListener(type, (e) => e.animationName === 'popin' && (e.target as Element).classList?.remove('pop-in'));
watchForUpdates(() => sceneName() === 'start');
// Hooks used by the automated play-through.
(window as any).__game = { save, session, go, persist };

void loadVoiceIndex().finally(() => go('start'));
