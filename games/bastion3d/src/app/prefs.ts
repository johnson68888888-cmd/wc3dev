// Player preferences kept in localStorage across visits (view only: never saved with a game, hashed or replayed).

import { type BuildChoice, DEFAULT_FAVORITES, validFavorites } from '../data/build-tabs.ts';
import { STUDY_SLOT } from '../data/building-study.ts';
import { SALVAGE_BAG } from '../data/forge.ts';
import { FRONTS } from '../data/fronts.ts';
import { DIFFICULTIES } from '../data/game.ts';
import { HINTS } from '../data/hints.ts';
import { LOOT } from '../data/loot.ts';
import { LOBBY_DEFAULT_MAP, MAP_CHOICES, type MapField, type MapSpec } from '../data/map.ts';
import { PALETTE_MODES, type PaletteKey } from '../data/palette.ts';
import { QUALITY } from '../data/quality.ts';
import { DEFAULT_RULES, type GameRules, normalizeRules } from '../data/rules.ts';
import {
  CAM_SPEEDS,
  type CamSpeed,
  GAME_SPEEDS,
  GFX,
  type GfxKey,
  HP_BARS,
  type HpBarKey,
  KEY_SLOTS,
  MOUSE_SENS,
  type MouseSens,
  UI_SCALES,
  type UiScale,
  VOICE_LANGS,
  type VoiceLang,
  WEATHER_DENSITY,
  type WeatherDensity,
} from '../data/settings.ts';
import { CAMERA } from '../data/view.ts';

export interface Prefs {
  buildFavorites: readonly BuildChoice[];
  /** Floating combat text: white numbers for ordinary hits (and 闪避 on a dodge), big red ones for crits. */
  dmgText: boolean;
  critText: boolean;
  /** Pointer lock on a battlefield press (Esc lets go), so edge panning works in a window. */
  lockMouse: boolean;
  /** Camera shake on slams, ruins and big skills (off: the camera never shakes). */
  shake: boolean;
  gearGlow: boolean;
  /** Pause the game when the tab is hidden or the window loses focus (focus-pause.ts). */
  pauseOnBlur: boolean;
  /** Graphics preset (data/settings.ts GFX). */
  gfx: GfxKey;
  hpBars: HpBarKey;
  /** Rain / snow particle density (data/settings.ts WEATHER_DENSITY), read live by weather-view.ts. */
  weatherDensity: WeatherDensity;
  /** Colour-vision palette (data/palette.ts), applied live: hud/settings.tsx applyPalette and palette.ts pal(). */
  palette: PaletteKey;
  /** HUD scale (data/settings.ts UI_SCALES), applied live by hud/ui-zoom.ts applyZoom. */
  uiScale: UiScale;
  /** Camera pan / wheel zoom sensitivity (data/settings.ts CAM_SPEEDS), read by camera.ts. */
  camSpeed: CamSpeed;
  camDefault: number;
  camMax: number;
  /** Pointer-lock virtual cursor & drag-rotation sensitivity (data/settings.ts MOUSE_SENS), read by camera/controls. */
  mouseSens: MouseSens;
  /** Lowest loot grade (data/quality.ts) whose drops show at all (lootShown). */
  lootMin: number;
  /** Auto-salvage choice a new game starts with (G.loot.auto: -1 off, else the highest quality melted). */
  pickupSalvage: number;
  /** Highest quality the backpack's one-click salvage breaks (data/forge.ts SALVAGE_BAG). */
  salvageQ: number;
  volMaster: number;
  volFx: number;
  volAmbient: number;
  volMusic: number;
  /** Unit voice language (data/settings.ts VOICE_LANGS): follow UI, Chinese or English; applied live. */
  voiceLang: VoiceLang;
  /** Game speed picked last (data/settings.ts GAME_SPEEDS): a new game starts at it; pausing leaves it alone. */
  speed: number;
  /** Rebound keys: `action.n` slot id (data/settings.ts KEY_SLOTS) → KeyboardEvent.code. */
  keys: Readonly<Record<string, string>>;
  /** First-time hints (data/hints.ts) on or off, and the ids already shown (hints.ts). */
  hints: boolean;
  hintsSeen: readonly string[];
  /** Best run score (0..100, run-stats.ts) per map + difficulty (bestKey), oldest first. */
  best: Readonly<Record<string, number>>;
  /** Last custom ARK-style match rules picked in the launcher (restored on next launch). */
  rules: GameRules;
  /** Last launcher map configuration (restored on next launch). */
  lobbyMap: MapSpec;
  /** Last custom map set up in the launcher: picking a campaign map in between does not lose it. */
  lobbyCustom: MapSpec;
  /** Last launcher difficulty multiplier (restored on next launch). */
  lobbyDiff: number;
}
export const PREF_DEFAULTS: Readonly<Prefs> = {
  buildFavorites: DEFAULT_FAVORITES,
  dmgText: true,
  critText: true,
  // opt-in: pointer lock freezes the OS cursor at the lock point, so clicking HUD menus unlocks back there
  lockMouse: false,
  shake: true,
  gearGlow: true,
  pauseOnBlur: true,
  gfx: 'auto',
  hpBars: 'hurt',
  weatherDensity: 1,
  palette: 'off',
  uiScale: 1,
  camSpeed: 1,
  camDefault: CAMERA.startDist,
  camMax: CAMERA.defaultMaxDist,
  mouseSens: 1,
  lootMin: 0,
  pickupSalvage: -1,
  salvageQ: SALVAGE_BAG.maxQ,
  volMaster: 1,
  volFx: 1,
  volAmbient: 1,
  volMusic: 1,
  voiceLang: 'en',
  speed: 1,
  keys: {},
  hints: true,
  hintsSeen: [],
  best: {},
  rules: { ...DEFAULT_RULES },
  lobbyMap: { ...LOBBY_DEFAULT_MAP },
  lobbyCustom: { ...LOBBY_DEFAULT_MAP },
  lobbyDiff: 1,
};

const KEY = `${STUDY_SLOT}.prefs`;
const VOICE_CHOICE = `${KEY}.voiceChoice`;

/** Slot id of a rebindable key, as stored in `Prefs.keys`. */
export const slotId = (s: { action: string; n: number }): string => `${s.action}.${s.n}`;
const SLOT_IDS = new Set(KEY_SLOTS.map(slotId));

const isBool = (v: unknown): v is boolean => typeof v === 'boolean';
const oneOf =
  <T extends string | number>(rows: readonly { key: T }[]) =>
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

const BEST_MAX = 100;
const isBest = (v: unknown): v is Record<string, number> =>
  typeof v === 'object' &&
  v !== null &&
  Object.keys(v).length <= BEST_MAX &&
  Object.entries(v).every(([k, n]) => /^[\w.]{1,60}$/.test(k) && intIn(0, 100)(n));

const MAP_FIELDS = Object.keys(MAP_CHOICES) as MapField[];
const SEED_MAX = 2 ** 31 - 1;

function normalizeLobbyMap(v: unknown): MapSpec {
  const out: Record<string, unknown> = { ...LOBBY_DEFAULT_MAP };
  if (typeof v !== 'object' || !v) return out as unknown as MapSpec;
  const o = v as Record<string, unknown>;
  if (typeof o.seed === 'number' && Number.isInteger(o.seed) && o.seed >= 0 && o.seed <= SEED_MAX) out.seed = o.seed;
  if (o.size === 'epic') out.size = 'vast';
  if (typeof o.start === 'number' && Number.isInteger(o.start) && FRONTS[Number(out.seed)]?.bases[o.start])
    out.start = o.start;
  for (const f of MAP_FIELDS) {
    const pick = o[f];
    if (typeof pick === 'string' && Object.hasOwn(MAP_CHOICES[f].options, pick)) out[f] = pick;
  }
  return out as unknown as MapSpec;
}

/** The map without its campaign start base: a custom map has none. */
function customPart({ start: _, ...m }: MapSpec): MapSpec {
  return m;
}

/** Validity check per pref: a stored value that fails it falls back to the default. */
const VALID: { [K in keyof Prefs]: (v: unknown) => v is Prefs[K] } = {
  buildFavorites: validFavorites,
  dmgText: isBool,
  critText: isBool,
  lockMouse: isBool,
  shake: isBool,
  gearGlow: isBool,
  pauseOnBlur: isBool,
  gfx: oneOf(GFX),
  hpBars: oneOf(HP_BARS),
  weatherDensity: oneOf(WEATHER_DENSITY),
  palette: oneOf(PALETTE_MODES),
  uiScale: oneOf(UI_SCALES),
  camSpeed: oneOf(CAM_SPEEDS),
  camDefault: intIn(CAMERA.minDist, CAMERA.maxDist),
  camMax: intIn(CAMERA.minDist, CAMERA.maxDist),
  mouseSens: oneOf(MOUSE_SENS),
  lootMin: intIn(0, QUALITY.length - 1),
  pickupSalvage: intIn(-1, LOOT.autoMax),
  salvageQ: intIn(0, SALVAGE_BAG.topQ),
  volMaster: isUnit,
  volFx: isUnit,
  volAmbient: isUnit,
  volMusic: isUnit,
  voiceLang: oneOf(VOICE_LANGS),
  speed: (v): v is number => (GAME_SPEEDS as readonly unknown[]).includes(v),
  keys: isKeys,
  hints: isBool,
  hintsSeen: isSeen,
  best: isBest,
  rules: (v): v is GameRules => typeof v === 'object' && v !== null,
  lobbyMap: (v): v is MapSpec => typeof v === 'object' && v !== null,
  lobbyCustom: (v): v is MapSpec => typeof v === 'object' && v !== null,
  lobbyDiff: (v): v is number => DIFFICULTIES.some((d) => d.v === v),
};

/** An untrusted object over the defaults: unknown keys and invalid values fall back to the defaults. */
export function normalizePrefs(o: unknown): Prefs {
  const p: Prefs = { ...PREF_DEFAULTS, rules: { ...DEFAULT_RULES }, lobbyMap: { ...LOBBY_DEFAULT_MAP } };
  if (typeof o !== 'object' || !o) return p;
  for (const k of Object.keys(p) as (keyof Prefs)[]) {
    const v = (o as Record<string, unknown>)[k];
    if (k === 'rules') p.rules = normalizeRules(v);
    else if (k === 'lobbyMap') p.lobbyMap = normalizeLobbyMap(v);
    else if (k === 'lobbyCustom') p.lobbyCustom = customPart(normalizeLobbyMap(v));
    else if (VALID[k](v)) (p as unknown as Record<string, unknown>)[k] = v;
  }
  p.camDefault = Math.min(p.camDefault, p.camMax);
  return p;
}

/** Stored prefs over the defaults; broken JSON falls back to the defaults. */
export function parsePrefs(raw: string | null): Prefs {
  try {
    return normalizePrefs(raw ? JSON.parse(raw) : null);
  } catch {
    return { ...PREF_DEFAULTS };
  }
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
export const PREFS: Prefs = storedPrefs(storage());

/** Preferences saved before separate English dialogue inherited the UI language. Keep explicit language choices. */
function storedPrefs(store: Storage | null): Prefs {
  const prefs = parsePrefs(store?.getItem(KEY) ?? null);
  if (prefs.voiceLang === 'auto' && !store?.getItem(VOICE_CHOICE)) prefs.voiceLang = PREF_DEFAULTS.voiceLang;
  return prefs;
}

export function setPref<K extends keyof Prefs>(k: K, v: Prefs[K]): void {
  PREFS[k] = v;
  if (k === 'voiceLang') storage()?.setItem(VOICE_CHOICE, '1');
  if (k === 'camMax' || k === 'camDefault') PREFS.camDefault = Math.min(PREFS.camDefault, PREFS.camMax);
  storage()?.setItem(KEY, JSON.stringify(PREFS));
}

/** View state: Alt held this frame, so the loot filter shows every drop (set by gear/loot-view.ts lootView). */
export const LOOT_PEEK = { all: false };
/** Whether a drop of loot grade `quality` (data/quality.ts index) shows at all (掉落显示: beam, gem, ring, name,
 *  minimap dot, click) under the filter; `all` (Alt held) shows every one. */
export const lootShown = (quality: number, all = LOOT_PEEK.all): boolean => all || quality >= PREFS.lootMin;

/** Key of a map + difficulty in `Prefs.best` (weather only dresses the map, so it is left out). */
export const bestKey = (m: MapSpec, diff: number): string =>
  `${m.seed}.${m.size}.${m.water}.${m.relief}.${m.biome}.${diff}${m.start === undefined ? '' : `.${m.start}`}`;
/** Best score stored for this map + difficulty, or -1 when never finished. */
export const bestScore = (m: MapSpec, diff: number): number => PREFS.best[bestKey(m, diff)] ?? -1;
/** Store `score` if it beats the stored best (the oldest entry goes past BEST_MAX); true when it did. */
export function recordBest(m: MapSpec, diff: number, score: number): boolean {
  const k = bestKey(m, diff);
  if (score <= (PREFS.best[k] ?? -1)) return false;
  const next = { ...PREFS.best };
  delete next[k];
  next[k] = score;
  const keys = Object.keys(next);
  for (const old of keys.slice(0, Math.max(0, keys.length - BEST_MAX))) delete next[old];
  setPref('best', next);
  return true;
}

/** Swaps every pref for `p` (a settings import) and stores it. */
export function replacePrefs(p: Prefs): void {
  Object.assign(PREFS, p);
  storage()?.setItem(VOICE_CHOICE, '1');
  storage()?.setItem(KEY, JSON.stringify(PREFS));
}
