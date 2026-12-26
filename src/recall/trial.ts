/**
 * What the endings of The Little Show and Share remember, on this tablet only: how many times each
 * has been opened (so the version, the sides and the situations change), which home card can be looked
 * at again, and which session that was in (so the later situation waits for another day's play).
 * Kept apart for each child and for the two together. Never what anybody chose.
 */
export type Lesson = 'show' | 'share';
export type Group = 'p1' | 'p2' | 'both';
export interface Memory {
  show: number;
  share: number;
  later: number;
  card?: Lesson;
  from?: number;
  /** the home card has not been opened since the last ending */
  fresh?: true;
}
/** The counts beside `groups` are from the first previews, which kept one set for everybody. */
export interface Trial extends Memory { v: 1; groups?: Partial<Record<Group, Memory>> }

const count = (n: unknown) => (typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < 1e6 ? n : 0);
export const freshTrial = (): Trial => ({ v: 1, show: 0, share: 0, later: 0 });

function readMemory(raw: unknown): Memory | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return;
  const r = raw as Record<string, unknown>;
  const out: Memory = { show: count(r.show), share: count(r.share), later: count(r.later) };
  if (r.card === 'show' || r.card === 'share') out.card = r.card;
  if (typeof r.from === 'number' && Number.isFinite(r.from) && r.from > 0) out.from = r.from;
  if (r.fresh === true && out.card) out.fresh = true;
  return out;
}

export function readTrial(raw: unknown): Trial | undefined {
  if (raw === undefined || raw === null) return;
  // the first preview kept a bare count of Show visits
  if (typeof raw === 'number') return { ...freshTrial(), show: count(raw) };
  if (typeof raw !== 'object' || (raw as Trial).v !== 1) return;
  const out: Trial = { v: 1, ...readMemory(raw)! };
  const groups = (raw as Trial).groups;
  if (groups && typeof groups === 'object') for (const id of ['p1', 'p2', 'both'] as const) {
    const g = readMemory(groups[id]);
    if (g) (out.groups ??= {})[id] = g;
  }
  return out;
}

/** What one group remembers. A group that has none yet carries on from an old preview's counts. */
export function memoryOf(trial: Trial, id: Group): Memory {
  const { show, share, later, card, from } = trial;
  return trial.groups?.[id] ?? { show, share, later, ...(card && { card }), ...(from && { from }) };
}

/**
 * Two visits of A, then two of B, and so on. The sides swap on every visit, so each child has been on
 * both sides of a version before the other one comes. `round` counts the visits to that version alone:
 * each ending's own tables are balanced over it, side by side.
 */
export const schedule = (visit: number) => ({
  variant: (Math.floor(visit / 2) % 2 ? 'B' : 'A') as 'A' | 'B',
  round: Math.floor(visit / 4) * 2 + (visit % 2),
});
