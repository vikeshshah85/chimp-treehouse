import { readShow, type Keepsake } from '../show/memory';
import { readTrial, type Trial } from '../recall/trial';
/** Everything the game remembers. Kept on the tablet only (localStorage + IndexedDB). */
export type PlayerId = 'p1' | 'p2';
export type HutGroup = PlayerId | 'both';
// Each group has its own open door and (optional) three-knock greeting.
export type Greeting = { v: 1; lead?: 0 | 1; gaps: number[] };
function greetings(raw: Save['hut']) {
  if (!raw || typeof raw !== 'object') return;
  const out: NonNullable<Save['hut']> = {};
  for (const id of ['p1','p2','both'] as const) {
    const g=raw[id];
    if (g?.v!==1 || !Array.isArray(g.gaps) || g.gaps.length>2 ||
      !g.gaps.every(n=>n===1 || n===2 || n===3)) continue;
    if (g.lead===0 || g.lead===1) out[id]={v:1,lead:g.lead,gaps:g.gaps};
    else if (g.lead===undefined && !g.gaps.length) out[id]={v:1,gaps:[]};
  }
  return out;
}

/** pic: which illustrated portrait to use ('a' or 'b'), or 'drawn' for the simple adjustable figure. */
export interface KidLook { skin: string; hair: string; style: string; top: string; pic: 'a' | 'b' | 'drawn' }
export interface ChimpLook { name: string; fur: string; costume: string }
export interface Spotted { t: number; habit: string; shown: boolean; clip?: string }

export interface Profile {
  id: PlayerId;
  name: string;
  color: string;
  kid: KidLook;
  chimp: ChimpLook;
  met: boolean;
  plays: Record<string, number>;
  /** when each habit was last played, so the treehouse can point out a place not played this week */
  last?: Record<string, number>;
  /** the island's stories: how each one ended last time, so its creatures can remember it */
  tales?: Record<string, { end: string; t: number }>;
  /** happy thoughts for the Sunny Window: built-in pictures a grown-up has switched off, and their own photos (kept on this tablet) */
  happy?: { off: string[]; photos: string[] };
  feelings: { t: number; f: string }[];
  spotted: Spotted[];
  plans: { t: number; plan: string }[];
}

export interface Save {
  v: 1;
  littleShow?: Keepsake;
  hut?: Partial<Record<HutGroup,Greeting>>;
  setup: boolean;
  profiles: [Profile, Profile];
  settings: { minutes: number; lock: boolean; mic: boolean; music: boolean; mirror: boolean; /** the Snow Party present in the treehouse */ snow: boolean };
  lockedUntil: number;
  sessions: { t: number; who: PlayerId[]; mins: number }[];
  /** how many times two players have chosen a place together: they take turns to choose */
  chooser?: number;
  /** how many times the boat has sailed: the island's weather changes with it */
  sailed?: number;
  /** the endings of The Little Show and Share: how often each has been seen, and the card for home */
  recall?: Trial;
}

// An opt-in tablet build accepts only its specified LAN host and port.
export const localPreview = ['127.0.0.1', 'localhost'].includes(location.hostname)
  || location.host === import.meta.env.VITE_SHOW_LAN_HOST;
export const showPreview = localPreview && /^#(show|story|island|hut|share|recall|recall-share|recall-later)(-solo)?$/.test(location.hash);
/** One version of the endings, picked by the address. Only ever set in a local preview, with its own storage. */
export const recall: 'A' | 'B' | undefined = (() => {
  if (!showPreview) return;
  const v = new URLSearchParams(location.search).get('recall')?.toUpperCase();
  return v === 'A' || v === 'B' ? v : location.hash.startsWith('#recall') ? 'A' : undefined;
})();
/** Do The Little Show and Share go on to their endings? Always in the real game; the older previews keep the old card. */
export const endings = !showPreview || !!recall;
// The real game must always read and write 'chimp-treehouse-v1': it holds the children's names and flowers.
const KEY =recall ? 'little-show-recall-v1' : showPreview ? 'little-show-preview-v1' : 'chimp-treehouse-v1';

function blankProfile(id: PlayerId): Profile {
  const first = id === 'p1';
  return {
    id,
    name: first ? 'Player 1' : 'Player 2',
    color: first ? '#ffb92e' : '#9b6bf2',
    kid: first
      ? { skin: '#d9a273', hair: '#3a2a22', style: 'short', top: '#3fb8af', pic: 'a' }
      : { skin: '#d9a273', hair: '#3a2a22', style: 'bunches', top: '#ff7a6b', pic: 'b' },
    chimp: first ? { name: 'Bongo', fur: '#8b5a3c', costume: 'none' } : { name: 'Pip', fur: '#c98b4b', costume: 'none' },
    met: false,
    plays: {},
    feelings: [],
    spotted: [],
    plans: [],
  };
}

function blank(): Save {
  return {
    v: 1,
    setup: false,
    profiles: [blankProfile('p1'), blankProfile('p2')],
    settings: { minutes: 15, lock: true, mic: false, music: true, mirror: false, snow: true },
    lockedUntil: 0,
    sessions: [],
  };
}

function load(): Save {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as Save;
      if (s && s.v === 1 && s.profiles?.length === 2) {
        const b = blank();
        s.littleShow=readShow(s.littleShow);
        s.hut=greetings(s.hut);
        s.recall=readTrial(s.recall);
        s.settings = { ...b.settings, ...s.settings };
        s.profiles = s.profiles.map((p, i) => ({ ...b.profiles[i], ...p, kid: { ...b.profiles[i].kid, ...p.kid }, chimp: { ...b.profiles[i].chimp, ...p.chimp } })) as [Profile, Profile];
        // Saves from before play dates were kept: a habit that has been played counts as played today.
        for (const p of s.profiles) {
          p.last ??= {};
          for (const habit of Object.keys(p.plays)) if (p.plays[habit] > 0) p.last[habit] ??= Date.now();
        }
        return s;
      }
    }
  } catch {
    /* fall through to a fresh save */
  }
  return blank();
}

export const save: Save = load();

export function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    /* storage full or blocked: carry on without saving */
  }
}

export function resetAll() {
  delete save.hut;
  delete save.littleShow;
  delete save.recall;
  localStorage.removeItem(KEY);
  Object.assign(save, blank());
}

export const profile = (id: PlayerId) => save.profiles[id === 'p1' ? 0 : 1];
export const other = (p: Profile) => save.profiles[p.id === 'p1' ? 1 : 0];

/** The current play session (not saved). */
export const session = {
  players: [] as Profile[],
  startedAt: 0,
  endsAt: 0,
  warned: false,
  checkedIn: false,
  active: false,
};

export function startSession(players: Profile[]) {
  session.players = players;
  session.startedAt = Date.now();
  session.endsAt = session.startedAt + save.settings.minutes * 60_000;
  session.warned = false;
  session.checkedIn = false;
  session.active = true;
}

export const timeLeft = () => session.endsAt - Date.now();
/** 0 at the start of a session, 1 when time is up. */
export const sessionProgress = () =>
  session.active ? Math.max(0, Math.min(1, (Date.now() - session.startedAt) / (session.endsAt - session.startedAt))) : 0;

export function isLocked() {
  return save.settings.lock && Date.now() < save.lockedUntil;
}

export function lockUntilTomorrow() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(5, 0, 0, 0);
  save.lockedUntil = d.getTime();
  persist();
}

export function notePlay(p: Profile, habit: string) {
  p.plays[habit] = (p.plays[habit] ?? 0) + 1;
  (p.last ??= {})[habit] = Date.now();
  persist();
}

export function noteTale(p: Profile, story: string, end: string) {
  (p.tales ??= {})[story] = { end, t: Date.now() };
  persist();
}
/** The most recent ending that any of these players has seen. */
export const tale = (players: Profile[], story: string) =>
  players.map((p) => p.tales?.[story]).filter((x) => !!x).sort((a, b) => b!.t - a!.t)[0];

const WEEK = 7 * 24 * 3600_000;
/** True if none of these players has played this habit in the last seven days. */
export const notPlayedThisWeek = (players: Profile[], habit: string) =>
  players.every((p) => !(p.last?.[habit] && Date.now() - p.last[habit] < WEEK));

/* ---------- IndexedDB for voice clips ---------- */
let dbp: Promise<IDBDatabase> | null = null;
function db(): Promise<IDBDatabase> {
  if (!dbp) {
    dbp = new Promise((res, rej) => {
      const r = indexedDB.open('chimp-treehouse', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('blobs');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  return dbp;
}

export async function putBlob(key: string, blob: Blob) {
  const d = await db();
  await new Promise<void>((res, rej) => {
    const tx = d.transaction('blobs', 'readwrite');
    tx.objectStore('blobs').put(blob, key);
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}

export async function getBlob(key: string): Promise<Blob | null> {
  try {
    const d = await db();
    return await new Promise((res) => {
      const r = d.transaction('blobs').objectStore('blobs').get(key);
      r.onsuccess = () => res((r.result as Blob) ?? null);
      r.onerror = () => res(null);
    });
  } catch {
    return null;
  }
}

export async function delBlob(key: string) {
  try {
    const d = await db();
    d.transaction('blobs', 'readwrite').objectStore('blobs').delete(key);
  } catch {
    /* ignore */
  }
}
