// Night: dusk before each wave, dawn a while after it starts; zombies are faster and hit harder, sight shrinks, and
// elite zombies (and champions) lead the night's wave. Balance changes go here.
import type { ItemKey } from './items.ts';
import { ZTYPE } from './zombies.ts';

export const NIGHT = {
  /** night falls `dusk` s before a wave (the warning comes at WAVE_DEF.warnBefore) and dawn breaks `len` s after it
   *  starts; the final wave's night never ends */
  dusk: 25,
  len: 55,
  /** at night: zombie speed × spd, zombie hits × dmg, soldiers' and towers' sight (target range) × sight */
  spd: 1.15,
  dmg: 1.25,
  sight: 0.8,
} as const;

/** Elite kinds by Z.rank value: 1 elite, 2 champion. The type, hp ×, hits ×, drawn ×, gold bounty on death. */
export const ELITE = [
  null,
  { name: '精英', type: ZTYPE.runner, hp: 4, pow: 1.6, sc: 1.2, gold: 8 },
  { name: '腐化巨尸', type: ZTYPE.fat, hp: 12, pow: 2.2, sc: 1.75, gold: 120 },
  null,
] as const;

/** Skin tint factors (RGB) of elites, camp leaders and champions. */
export const ELITE_TINT = [1.35, 0.7, 0.7] as const;

/** Elites in night wave k from wave `from`: base + perWave × k; a champion leads every `champEvery`-th wave (not
 *  the final one, which has the boss) and drops one of `loot`. */
export const NIGHT_WAVE = {
  from: 2,
  base: 2,
  perWave: 1,
  champEvery: 3,
  loot: ['gloves', 'armor', 'scope', 'sword'] as readonly ItemKey[],
} as const;
