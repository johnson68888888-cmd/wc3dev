// The room each body fills as it stands, for the pointer: a stag is as long as he is high, a falcon hangs in the air.
// Measured on the idle pose of the shipped models at game size; a wrong row shows as clicks that miss the body.

import { wildKind } from './frontier.ts';
import { GUARD_KEY, type GuardId, guardOf } from './hall-posts.ts';
import { GLB_HEROES } from './hero-glb.ts';
import type { Helper } from './horde-industry.ts';
import { HOST } from './legion.ts';
import { LORD_RANK, STAG } from './lords.ts';
import { UDEF, type UnitDef } from './units.ts';

/** Metres behind and ahead of the point it stands on, to each side, and from `low` to `top` above the ground. */
export type BodyShape = readonly [tail: number, head: number, side: number, low: number, top: number];

/** The hirelings, guards, beasts and lords, by the name their portrait has. */
const OWN: Readonly<Record<string, BodyShape>> = {
  'reef-pincer': [2.55, 2.6, 1.3, 0, 1.65],
  'ray-hunter': [0.25, 0.5, 0.5, 0, 2],
  'scarlet-veil': [1, 1.05, 1.25, 0.6, 3.65],
  'tide-priest': [0.15, 0.4, 0.45, 0, 2],
  'abyss-empress': [0.55, 0.95, 2, 0, 6.2],
  'drowned-guard': [0.7, 0.7, 2, 0, 3.65],
  'crown-stag': [2.75, 2.95, 2.2, 0, 6.6],
  'iron-stag-beetle': [1.95, 1.85, 1.5, 0, 1.55],
  'ivory-priestess': [0.2, 0.4, 0.65, 0, 2.15],
  'net-hunter': [0.2, 1, 0.3, 0, 1.8],
  'tomb-oak': [1.05, 1.25, 2.15, 0, 4],
  'tusk-boar': [1.15, 1.3, 0.55, 0, 1.8],
  'web-spider': [0.85, 0.8, 1.15, 0, 1.55],
  'woodland-pikeman': [0.65, 1.3, 0.65, 0, 2.05],
  'sky-emperor': [2.55, 2.55, 5.25, 0, 7.1],
  'sky-ascended': [2.55, 2.7, 4.55, 0, 8.7],
  'steel-guard': [0.35, 0.7, 1, 0, 2.25],
  'sky-falcon': [0.75, 0.85, 2.05, 2.35, 3.85],
  'storm-wolf': [1.7, 1.8, 0.5, 0, 1.7],
  'sky-mender': [1, 0.85, 0.8, 1.15, 3.1],
  'rift-scorpion': [2.4, 2.55, 1.9, 0, 2.7],
  'sky-arbiter': [0.65, 0.65, 1, 0, 2.8],
  'mountain-titan': [1.45, 2.05, 2.45, 0, 4.75],
  'star-drake': [3.55, 3.4, 2.4, 0, 4.4],
  bear: [1.3, 1.35, 0.7, 0, 1.8],
  caldera: [1.4, 1.65, 2.95, 0, 7],
  'dwarf-gunner': [0.25, 1.15, 0.4, 0, 1.55],
  'dwarf-mortar': [0.35, 1.05, 0.5, 0, 1.7],
  'hammer-guard': [0.3, 0.7, 0.55, 0, 1.55],
  colossus: [0.65, 1.5, 1.6, 0, 3.8],
  ogre: [0.45, 1.65, 1.45, 0, 2.55],
  'stone-warden': [0.5, 0.85, 1.35, 0, 2.75],
  wolf: [1.15, 0.85, 0.25, 0, 1.15],
  'bone-emperor': [3.65, 1.75, 4.3, 0.6, 8.55],
  'abyss-mother': [3.3, 2.8, 4.2, 0, 9.4],
  'fallen-emperor': [0.7, 0.75, 2.35, 0.6, 5],
  'eclipsed-god': [1, 0.75, 2.25, 0, 4.85],
  'runaway-god': [3.05, 1.65, 4.85, 0, 9.5],
  'blood-guard': [0.45, 0.25, 0.5, 0, 2.05],
  'blood-warlock': [0.35, 0.2, 0.5, 0, 2.05],
  'blood-headsman': [0.2, 0.25, 0.55, 0, 2.05],
  'pale-widow': [1.7, 0.95, 2.9, 0.8, 5.55],
  'blood-ancestor': [2.4, 0.5, 3.15, 0.55, 7.35],
  'pyre-magister': [0.5, 0.55, 0.8, 0, 3.05],
  'frost-saint': [0.5, 0.9, 1.2, 0, 3],
  'star-archon': [0.5, 0.8, 1.45, 0, 3.15],
  'thunder-arbiter': [0.4, 0.7, 0.7, 0, 3.1],
  'time-weaver': [0.25, 0.7, 0.9, 0, 3.25],
  'arcane-lord': [0.55, 0.9, 1.15, 0, 4.45],
  'arcane-goddess': [0.85, 1.3, 1.55, 0.85, 5.9],
  'arcane-empress': [0.55, 1.35, 1.25, 0, 6.15],
  'flame-adept': [0.3, 0.3, 0.55, 0, 1.85],
  'storm-adept': [0.25, 0.65, 0.5, 0, 1.95],
  'frost-adept': [0.25, 0.35, 0.4, 0, 1.85],
  'star-archer': [0.15, 0.35, 0.3, 0, 1.9],
  'rune-guard': [0.3, 0.4, 0.85, 0, 2.35],
  'dawn-sister': [0.2, 0.45, 0.35, 0, 1.9],
};
/** The horde's legions and helpers, by the number of their model. */
const HORDE: Readonly<Record<string, BodyShape>> = {
  C01: [0.3, 1, 1.1, 0, 3.8],
  C02: [0.7, 0.9, 1, 0, 3.3],
  E02: [0.6, 1.35, 1.15, 0, 3.55],
  E04: [1.65, 1.45, 0.6, 0, 1.75],
  E06: [0.5, 0.5, 1, 0, 3.3],
  F02: [2.05, 1.55, 2.55, 0, 5.1],
  F04: [2.1, 2.1, 2.7, 0, 5.35],
  F06: [2.75, 2.6, 1.45, 0, 3.2],
  F08: [1.35, 1.3, 2.55, 0, 5.6],
  H01: [0.1, 0.45, 0.4, 0, 1.9],
  H02: [1.1, 1.25, 0.55, 0, 1.45],
  H03: [0.55, 0.95, 0.3, 0, 1.15],
  H04: [0.4, 0.85, 0.9, 0, 2.65],
  S02: [0.25, 0.35, 0.8, 0, 2],
  S04: [0.65, 0.8, 0.3, 0, 0.95],
  S06: [0.35, 0.4, 0.9, 0, 2.5],
  U01: [0.55, 0.6, 1.4, 0, 3],
  U02: [0.95, 1.05, 0.65, 0, 1.55],
  U03: [0.25, 0.35, 1.45, 2.3, 4.6],
  U04: [0.7, 0.65, 0.6, 0, 0.7],
  U05: [0.25, 0.4, 0.8, 0, 2.5],
  U06: [0.4, 0.65, 0.85, 0, 2.8],
};
/** Somebody on two legs, `h` metres tall. */
const upright = (h: number): BodyShape => [0.18 * h, 0.27 * h, 0.27 * h, 0, h];
/** The crowd's four bodies at scale 1. */
export const CROWD_SHAPE: readonly BodyShape[] = [upright(1.75), upright(1.5), upright(1.95), upright(2.3)];
/** By the slot Z.host holds, by the helper's trade, and by the rank of a beast, guard or lord. */
export const HOST_SHAPE: readonly (BodyShape | undefined)[] = [undefined, ...HOST.map((h) => HORDE[h.id])];
export const helperShape = (job: Helper): BodyShape => HORDE[job];
const COFFIN: BodyShape = [0.8, 0.8, 0.8, 0, 3];
const ofGuard = (id: GuardId): BodyShape => (id === 'coffin' ? COFFIN : OWN[GUARD_KEY[id]]);
export function rankShape(rank: number): BodyShape | undefined {
  if (rank === LORD_RANK.caldera) return OWN.caldera;
  if (rank === LORD_RANK.stag) return OWN[STAG];
  const guard = guardOf(rank);
  return guard ? ofGuard(guard) : OWN[wildKind(rank) ?? ''];
}

const drawn = (d: UnitDef): number =>
  d.hero ? GLB_HEROES[d.key as keyof typeof GLB_HEROES].perSc * d.sc : 1.72 * d.sc;
const MEN: ReadonlyMap<string, BodyShape> = new Map(
  Object.values(UDEF).map((d) => [d.key, OWN[d.key] ?? upright(drawn(d))]),
);
export const unitShape = (key: string): BodyShape => MEN.get(key) as BodyShape;
