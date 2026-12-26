import { go } from '../core/scene';
import { persist, recall, save, session, timeLeft } from '../core/store';
import { freshTrial, type Group, type Lesson, type Memory, memoryOf, schedule } from './trial';

const group = (): Group => (session.players.length === 2 ? 'both' : session.players[0].id);

/** What these players remember, if there is anything. Looking changes nothing. */
export const remembered = (): Memory | undefined => save.recall && memoryOf(save.recall, group());

function change(fn: (m: Memory) => void) {
  const trial = (save.recall ??= freshTrial()), m = { ...memoryOf(trial, group()) };
  fn(m);
  (trial.groups ??= {})[group()] = m;
  persist();
}
/** The home card for this lesson can now be looked at in the treehouse. */
const keep = (m: Memory, lesson: Lesson) => {
  m.card = lesson;
  m.from = session.startedAt;
  m.fresh = true;
};
export const cardOpened = () => change((m) => { delete m.fresh; });

/**
 * Which visit this is, and so which version and which side. In a local preview the address picks the
 * version, and `&visit=N` a visit, without playing through the others. The real game ignores both.
 */
export function nextVisit(id: Lesson | 'later') {
  let visit = remembered()?.[id] ?? 0;
  if (recall) {
    const forced = Number(new URLSearchParams(location.search).get('visit') ?? NaN);
    if (Number.isInteger(forced) && forced >= 0 && forced < 1e6) visit = forced;
  }
  change((m) => {
    m[id] = visit + 1;
    if (id !== 'later') keep(m, id);
  });
  if (recall || id === 'later') return { variant: recall ?? 'A', round: visit };
  return schedule(visit);
}

/** The longest an ending takes with nobody touching it is about 50 seconds. With less left than this, it is not started. */
const ROOM = 55_000;
/** The game is over and counted. On to its ending, or straight home if today's time is nearly up. */
export function toEnding(lesson: Lesson) {
  if (timeLeft() >= ROOM) return go(lesson === 'show' ? 'recall' : 'recall-share');
  change((m) => keep(m, lesson));
  go('hub');
}
