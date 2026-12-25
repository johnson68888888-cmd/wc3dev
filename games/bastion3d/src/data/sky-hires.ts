// The sky forge in the player's pay: what each machine costs and who sells it. Their numbers are the wild guards' own
// (sky-units.ts); only the lords' altar limits how many may serve.
import { courtHire } from './arcane-hires.ts';
import type { UnitId } from './sky-units.ts';
import { SKY_KEY, SKY_STATS } from './sky-wild.ts';

/** The mercenary camp sells these while the hive is held. */
export const SKY_TROOPS = [SKY_KEY.U01, SKY_KEY.U02, SKY_KEY.U03, SKY_KEY.U04, SKY_KEY.U05] as const;
/** The lords' altar raises these once the emperor's second form has fallen. */
export const SKY_PACT = [SKY_KEY.U06, SKY_KEY.U07, SKY_KEY.U08, SKY_KEY.J2] as const;
/** The name a unit was hired under: whatever form a lord is in, there is one of him. */
export const hiredAs = (key: string): string => (key === SKY_KEY.J3 ? SKY_KEY.J2 : courtHire(key));

const ARMS: readonly UnitId[] = ['U01', 'U02', 'U03', 'U05', 'U06', 'U07', 'J2', 'J3'];
const pay = (id: UnitId, gold: number, pop: number, bt: number) => ({
  ...SKY_STATS[id],
  gold,
  wood: 0,
  pop,
  bt,
  melee: ARMS.includes(id),
  sight: id === 'J2' || id === 'J3' ? 22 : 16,
  tint: [1, 1, 1] as const,
  guest: { id, body: SKY_STATS[id].body },
});
export const SKY_UNITS = {
  [SKY_KEY.U01]: pay('U01', 290, 3, 12),
  [SKY_KEY.U02]: pay('U02', 200, 2, 10),
  [SKY_KEY.U03]: pay('U03', 190, 2, 10),
  [SKY_KEY.U04]: pay('U04', 180, 2, 12),
  [SKY_KEY.U05]: pay('U05', 420, 5, 18),
  [SKY_KEY.U06]: pay('U06', 480, 5, 20),
  [SKY_KEY.U07]: pay('U07', 750, 8, 26),
  [SKY_KEY.U08]: pay('U08', 700, 7, 26),
  [SKY_KEY.J2]: pay('J2', 1800, 16, 45),
  // never sold: what the emperor turns into
  [SKY_KEY.J3]: pay('J3', 1800, 16, 45),
};
