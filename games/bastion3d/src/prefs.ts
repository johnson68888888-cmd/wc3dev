// Player preferences kept in localStorage across visits (not part of a game: neither saved nor hashed).

/** Floating combat text: white numbers for ordinary hits (and 闪避 on a dodge), big red ones for crits. */
export interface Prefs {
  dmgText: boolean;
  critText: boolean;
}
export const PREF_DEFAULTS: Readonly<Prefs> = { dmgText: true, critText: true };
const KEY = 'bastion3d.prefs';

/** Stored prefs over the defaults; unknown keys, wrong types and broken JSON fall back to the defaults. */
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
    if (typeof v === 'boolean') p[k] = v;
  }
  return p;
}

/** The prefs in force; change them with setPref. */
export const PREFS: Prefs = parsePrefs(globalThis.localStorage?.getItem(KEY) ?? null);

export function setPref(k: keyof Prefs, v: boolean): void {
  PREFS[k] = v;
  globalThis.localStorage?.setItem(KEY, JSON.stringify(PREFS));
}
