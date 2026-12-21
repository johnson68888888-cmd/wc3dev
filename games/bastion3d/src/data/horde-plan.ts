// The horde's plan (design/horde-buildings.md 5.1): phases taken in order, each with what the horde may spend its
// essence on and how it spends it. A phase begins once all its `from` checks hold and never goes back; within a
// phase the horde brain still scores which nest builds what (ai/horde-raise.ts), the plan only says which goals are
// open. Other horde code reads the current phase through ai/horde-plan.ts.

import { t } from '../i18n/t.ts';
import { NESTS, TROOPS } from './horde-buildings.ts';

/** What the horde may do (ai/horde-plan.ts hordeMay): bone spikes at a pressed nest, spikes bracing the nest nearest
 *  the command center against a massed army, defenders bought at a nest under attack, spawning pools, rot lanes to
 *  new nests, pool research, night raids. */
export type HordeAct = 'spike' | 'brace' | 'defend' | 'pool' | 'lane' | 'mutate' | 'surge';

/** Named checks (ai/horde-plan.ts CHECKS): the pool wave came, every mutation is done or under way, the last wave
 *  came, the King fell after it. */
export type HordeCheck = 'poolWave' | 'bred' | 'final' | 'kingDown';

export interface HordePhase {
  name: string;
  from: readonly HordeCheck[];
  acts: readonly HordeAct[];
  /** standing spawning pools at most, all nests together */
  pools: number;
  /** a night raid once essence passes the reserve by this much */
  surge: number;
  /** on entering, all essence goes into one last raid from every nest */
  allIn?: boolean;
}

const EARLY = ['spike', 'brace', 'defend', 'lane', 'mutate', 'surge'] as const satisfies readonly HordeAct[];
const ALL = [...EARLY, 'pool'] as const satisfies readonly HordeAct[];
/** With the King down the horde only guards its nests, after one last raid. */
const STAND = ['spike', 'brace', 'defend'] as const satisfies readonly HordeAct[];

export const HORDE_PLAN = [
  { name: t`扩巢`, from: [], acts: EARLY, pools: 0, surge: TROOPS.surge },
  { name: t`孵化`, from: ['poolWave'], acts: ALL, pools: 2, surge: TROOPS.surge },
  { name: t`攻势`, from: ['bred'], acts: ALL, pools: NESTS.max, surge: TROOPS.surge },
  { name: t`终局`, from: ['final'], acts: ALL, pools: NESTS.max, surge: TROOPS.surge },
  { name: t`残局`, from: ['final', 'kingDown'], acts: STAND, pools: 0, surge: TROOPS.surge, allIn: true },
] as const satisfies readonly HordePhase[];
