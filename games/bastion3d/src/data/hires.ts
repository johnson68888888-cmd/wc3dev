// Recruitable garrison veterans use the dimensions of their animated field rigs.

import { t } from '../i18n/t.ts';
import { FURNACE } from './caldera.ts';
import type { Hire } from './frontier.ts';
import { CREW } from './siege.ts';
import type { UnitDef } from './units.ts';
import type { Vitals } from './vitals.ts';
export const CONTRACTS = {
  'hammer-guard': {
    name: t`铁锤卫士`,
    atkType: 'normal',
    armorType: 'heavy',
    gold: 140,
    wood: 35,
    pop: 2,
    hp: 540,
    range: 1.75,
    sight: 13,
    dmg: 48,
    rate: 1.55,
    spd: 3.35,
    bt: 10,
    tint: [1, 1, 1],
    sc: 1.76,
    melee: true,
    armor: 6,
    taunt: 6,
  },
  'dwarf-gunner': {
    name: t`矮人火枪手`,
    atkType: 'pierce',
    armorType: 'medium',
    gold: 115,
    wood: 25,
    pop: 2,
    hp: 200,
    range: 16,
    sight: 18,
    dmg: 38,
    rate: 1.35,
    spd: 3.45,
    bt: 9,
    tint: [1, 1, 1],
    sc: 1.74,
    armor: 2,
    crit: 0.15,
    critMul: 2,
  },
  'dwarf-mortar': { ...CREW, name: t`矮人迫击炮手`, gold: 190, wood: 85, hp: 300, dmg: 48, rate: 3, sc: 1.84 },
} as const satisfies Record<Hire, Omit<UnitDef, 'key' | keyof Vitals>>;

export const HIRE_WINDUP = {
  'hammer-guard': FURNACE.contact,
  'dwarf-gunner': FURNACE.contact,
  'dwarf-mortar': FURNACE.contact,
} as const;
