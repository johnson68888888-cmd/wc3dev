// The codex across games (legacy record): legends, set pieces and special gear the hero has carried once; a full
// page pays its shards once. View side: reads carried gear, never the sim's state.
import { CODEX } from '../data/codex.ts';
import { BLOODBLADE, SOULBOX } from '../data/growth.ts';
import { HERO_KINDS, HEROES, type HeroKindDef } from '../data/hero.ts';
import { LEGEND, LEGEND_KEYS } from '../data/legend.ts';
import { SET_KEYS, SETS } from '../data/sets.ts';
import type { Gear } from '../gear/gear.ts';
import { t } from '../i18n/t.ts';
import { G, heroKindDef } from '../sim/game-state.ts';
import { legacy, saveLegacy } from './legacy.ts';

/** A codex entry: its id in the record and its shown name. */
export interface CodexEntry {
  id: string;
  name: string;
}
/** Codex pages: legends, set pieces, special gear. */
/** A hero kind's artifact entry, if it has an artifact. */
const artEntry = ({ artifact: A }: HeroKindDef): CodexEntry[] => (A ? [{ id: A.codexId, name: A.name }] : []);

export const CODEX_PAGES: readonly { key: string; name: string; entries: CodexEntry[] }[] = [
  { key: 'legend', name: t`传奇`, entries: LEGEND_KEYS.map((k) => ({ id: `leg:${k}`, name: LEGEND[k].name })) },
  {
    key: 'set',
    name: t`套装`,
    entries: SET_KEYS.flatMap((s) => SETS[s].pieces.map((p, i) => ({ id: `set:${s}:${i}`, name: p.name }))),
  },
  {
    key: 'special',
    name: t`特殊`,
    entries: [
      { id: 'blade', name: BLOODBLADE.name },
      { id: 'box', name: SOULBOX.name },
      ...HERO_KINDS.flatMap((k) => artEntry(HEROES[k])),
    ],
  },
];

/** The codex entry of g, or '' when it has none. */
export function codexId(g: Gear): string {
  if (g.leg) return `leg:${g.leg}`;
  if (g.set) return `set:${g.set}:${g.piece ?? 0}`;
  if (g.grow !== undefined) return 'blade';
  if (g.ate) return 'box';
  return g.art ? (heroKindDef().artifact?.codexId ?? '') : '';
}

/** Notes every carried item's entry; a page completed for the first time pays CODEX.reward shards. Returns the pages
 *  completed now. */
export function codexSeen(): string[] {
  if (G.rules.dayCycle) return [];
  const rec = legacy.value;
  const seen = new Set(rec.codex);
  for (const it of G.hero.items) if (typeof it === 'object' && it && codexId(it)) seen.add(codexId(it));
  if (seen.size === rec.codex.length) return [];
  const full = CODEX_PAGES.filter((p) => !rec.paid.includes(p.key) && p.entries.every((e) => seen.has(e.id)));
  const paid = [...rec.paid, ...full.map((p) => p.key)];
  saveLegacy({ ...rec, codex: [...seen], paid, shards: rec.shards + full.length * CODEX.reward });
  return full.map((p) => p.name);
}
