// Player preferences kept in localStorage across visits (view only: never saved with a game, hashed or replayed).
import { HINTS } from './data/hints.ts';
import { QUALITY } from './data/quality.ts';
import { GAME_SPEEDS, GFX, type GfxKey, HP_BARS, type HpBarKey, KEY_SLOTS } from './data/settings.ts';

export interface Prefs {
  /** Floating combat text: white numbers for ordinary hits (and 闪避 on a dodge), big red ones for crits. */
  dmgText: boolean;
  critText: boolean;
  /** Pointer lock on a battlefield press (Esc lets go), so edge panning works in a window. */
  lockMouse: boolean;
  /** Camera shake on slams, ruins and big skills (off: the camera never shakes). */
  shake: boolean;
  /** Graphics preset (data/settings.ts GFX). */
  gfx: GfxKey;
  hpBars: HpBarKey;
  /** Lowest loot grade (data/quality.ts) whose drops get a light beam. */
  lootMin: number;
  volMaster: number;
  volFx: number;
  volAmbient: number;
  volMusic: number;
  /** Game speed picked last (data/settings.ts GAME_SPEEDS): a new game starts at it; pausing leaves it alone. */
  speed: number;
  /** Rebound keys: `action.n` slot id (data/settings.ts KEY_SLOTS) → KeyboardEvent.code. */
  keys: Readonly<Record<string, string>>;
  /** First-time hints (data/hints.ts) on or off, and the ids already shown (hints.ts). */
  hints: boolean;
  hintsSeen: readonly string[];
}
export const PREF_DEFAULTS: Readonly<Prefs> = {
  dmgText: true,
  critText: true,
  // scripted browsers (Playwright) start unlocked, so their absolute mouse clicks land where they aim
  lockMouse: !globalThis.navigator?.webdriver,
  shake: true,
  gfx: 'auto',
  hpBars: 'hurt',
  lootMin: 0,
  volMaster: 1,
  volFx: 1,
  volAmbient: 1,
  volMusic: 1,
  speed: 1,
  keys: {},
  hints: true,
  hintsSeen: [],
};
const KEY = 'bastion3d.prefs';

/** Slot id of a rebindable key, as stored in `Prefs.keys`. */
export const slotId = (s: { action: string; n: number }): string => `${s.action}.${s.n}`;
const SLOT_IDS = new Set(KEY_SLOTS.map(slotId));

const isBool = (v: unknown): v is boolean => typeof v === 'boolean';
const oneOf =
  <T extends string>(rows: readonly { key: T }[]) =>
  (v: unknown): v is T =>
    rows.some((r) => r.key === v);
const intIn =
  (lo: number, hi: number) =>
  (v: unknown): v is number =>
    Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;
const isUnit = (v: unknown): v is number => typeof v === 'number' && v >= 0 && v <= 1;
const HINT_IDS = new Set<string>(HINTS.map((h) => h.id));
const isSeen = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((x) => typeof x === 'string' && HINT_IDS.has(x));
const isKeys = (v: unknown): v is Record<string, string> =>
  typeof v === 'object' &&
  v !== null &&
  Object.entries(v).every(([k, c]) => SLOT_IDS.has(k) && typeof c === 'string' && /^\w{1,20}$/.test(c));

/** Validity check per pref: a stored value that fails it falls back to the default. */
const VALID: { [K in keyof Prefs]: (v: unknown) => v is Prefs[K] } = {
  dmgText: isBool,
  critText: isBool,
  lockMouse: isBool,
  shake: isBool,
  gfx: oneOf(GFX),
  hpBars: oneOf(HP_BARS),
  lootMin: intIn(0, QUALITY.length - 1),
  volMaster: isUnit,
  volFx: isUnit,
  volAmbient: isUnit,
  volMusic: isUnit,
  speed: (v): v is number => (GAME_SPEEDS as readonly unknown[]).includes(v),
  keys: isKeys,
  hints: isBool,
  hintsSeen: isSeen,
};

/** Stored prefs over the defaults; unknown keys, invalid values and broken JSON fall back to the defaults. */
export function parsePrefs(raw: string | null): Prefs {
  const p: Prefs = { ...PREF_DEFAULTS };
  let o: unknown = null;
  try {
    o = raw ? JSON.parse(raw) : null;
  } catch {
    return p;
  }
  if (typeof o !== 'object' || !o) return p;
  for (const k of Object.keys(p) as (keyof Prefs)[]) {
    const v = (o as Record<string, unknown>)[k];
    if (VALID[k](v)) (p as unknown as Record<string, unknown>)[k] = v;
  }
  return p;
}

/** localStorage, or null where reading it throws (sandboxed iframes such as published artifacts). */
function storage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** The prefs in force; change them with setPref. */
export const PREFS: Prefs = parsePrefs(storage()?.getItem(KEY) ?? null);

export function setPref<K extends keyof Prefs>(k: K, v: Prefs[K]): void {
  PREFS[k] = v;
  storage()?.setItem(KEY, JSON.stringify(PREFS));
}

/** Whether a drop of loot grade `quality` (data/quality.ts index) gets its light beam (掉落品质过滤). */
export const lootBeamShown = (quality: number): boolean => quality >= PREFS.lootMin;
