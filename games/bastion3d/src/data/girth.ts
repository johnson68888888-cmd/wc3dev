// How much room each body takes in a fight: the radius others keep clear of, and how near a melee attacker stands to
// its victim. Paths and doors still use the narrow ZT / SOLDIER radii, so that nobody gets stuck in a passage.
import { FATHER } from './father.ts';
import { GUARD_IDS, GUARD_STATS, type GuardId } from './hall-posts.ts';
import { HELPERS, type Helper } from './horde-industry.ts';
import { HOST } from './legion.ts';
import { isGiant } from './lords.ts';
import { SOLDIER, UDEF, type UnitDef, type UnitKey } from './units.ts';
import { ZT } from './zombies.ts';

/** `body`: radius (m), from the trunk and shoulders of the model at game height; `reach`: metres from its centre to
 *  the victim's at which the blow of the clip lands (none: the unit's own range or the crowd's rule). */
interface Girth {
  body: number;
  reach?: number;
}
const HOST_BODY: Readonly<Record<string, number>> = {
  F02: 1.2,
  F04: 1.3,
  F06: 1.4,
  F08: 1.3,
  U01: 0.8,
  U02: 0.78,
  U03: 0.5,
  U04: 0.7,
  U05: 0.4,
  U06: 0.45,
  S02: 0.5,
  S04: 0.45,
  S06: 0.5,
  E02: 0.8,
  E04: 0.7,
  E06: 0.6,
  C01: 0.8,
  C02: 0.7,
};
/** The helpers' blows, measured on their attack clips: hammer, shoulder, jaws and axe. */
const HELPER: Readonly<Record<Helper, Girth>> = {
  H01: { body: 0.42, reach: 1.5 },
  H02: { body: 0.72, reach: 2.05 },
  H03: { body: 0.45, reach: 1.85 },
  H04: { body: 0.66, reach: 2 },
};
const JOBS = Object.keys(HELPERS) as Helper[];
const HOSTS = ZT.length;
const DUTIES = HOSTS + HOST.length;
const GUARDS = DUTIES + JOBS.length;
/** Every size, by the index sizeOfHost / sizeOfJob give; the first ones are the crowd's types. Integers go through
 *  the hot loops, so that no double is boxed. */
const SIZES: readonly Girth[] = [
  ...ZT.map((t) => ({ body: t.rad })),
  ...HOST.map((h) => ({ body: HOST_BODY[h.id], reach: h.range })),
  ...JOBS.map((j) => HELPER[j]),
  ...GUARD_IDS.map((id) => ({ body: GUARD_STATS[id].body })),
  { body: FATHER.body },
];
export const sizeOfHost = (slot: number): number => HOSTS + slot - 1;
export const sizeOfJob = (job: Helper): number => DUTIES + JOBS.indexOf(job);
export const sizeOfGuard = (id: GuardId): number => GUARDS + GUARD_IDS.indexOf(id);
export const FATHER_SIZE = GUARDS + GUARD_IDS.length;
export const BODY = Float64Array.from(SIZES, (s) => s.body);
/** 0 where the crowd's own rule gives the reach. */
export const REACH = Float64Array.from(SIZES, (s) => s.reach ?? 0);

/** An attacker is not pushed nearer than its reach less `slack`; from `ranged` m on a reach is a shot or a spell, and
 *  only the bodies count. */
export const STAND = { slack: 0.15, ranged: 3.25 } as const;

/** Radius of a soldier's body in a fight, by kind. */
export const SOLDIER_BODY = Object.fromEntries(
  Object.values(UDEF).map((d) => [
    d.key,
    d.guest?.body ?? (isGiant(d.key) ? d.sc * 0.21 : Math.max(SOLDIER.rad, d.sc * 0.25)),
  ]),
) as Record<UnitKey, number>;
/** What a victim's body adds to the reach of whoever attacks it: giants are struck at the hide, not at the heart. */
export const beyond = ({ key, guest }: UnitDef): number =>
  guest || isGiant(key) ? SOLDIER_BODY[key] - SOLDIER.rad : 0;
export const bodyOf = (d: UnitDef): number => SOLDIER_BODY[d.key];
