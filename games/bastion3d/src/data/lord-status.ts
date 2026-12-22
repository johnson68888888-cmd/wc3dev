// The field bosses' rows of the status table (status.ts): their auras and what their skills leave on soldiers.

import { t } from '../i18n/t.ts';
import { FLAME_AURA, MOUNTAIN_LORD, SPELLS } from './caldera.ts';
import { CROWN_STAG } from './lords.ts';
import { BLOOD_THIRST, HORN_RUSH, STAG_CAST, STAG_CASTS, THORN_TIDE } from './thornwood-skills.ts';

const less = (k: number): string => `-${Math.round((1 - k) * 100)}%`;
const THIRST_TIP = t`移动速度 ${less(BLOOD_THIRST.spd)}，受到的治疗 ${less(BLOOD_THIRST.heal)}`;

export const LORD_STATUS = {
  furnace: {
    name: FLAME_AURA.name,
    kind: 'aura',
    icon: 'status:burn',
    on: 'soldier',
    from: MOUNTAIN_LORD.name,
    tip: t`${FLAME_AURA.radius} 米内的敌军每秒失去 ${FLAME_AURA.flat} 点生命和最大生命的 ${FLAME_AURA.fraction * 100}%。首领免疫。`,
  },
  scorched: {
    name: t`灼烧`,
    kind: 'debuff',
    icon: 'status:burn',
    on: 'soldier',
    from: FLAME_AURA.name,
    tip: t`每秒失去 ${FLAME_AURA.flat} 点生命和最大生命的 ${FLAME_AURA.fraction * 100}%。`,
    cure: t`离开 ${FLAME_AURA.radius} 米光环范围`,
  },
  bloodthirst: {
    name: BLOOD_THIRST.name,
    kind: 'aura',
    icon: 'bloodlust',
    on: 'soldier',
    from: CROWN_STAG.name,
    tip: t`${BLOOD_THIRST.radius} 米内的敌军${THIRST_TIP}。首领免疫。`,
  },
  drained: {
    name: t`噬血`,
    kind: 'debuff',
    icon: 'bloodlust',
    on: 'soldier',
    from: BLOOD_THIRST.name,
    tip: t`${THIRST_TIP}。`,
    cure: t`离开 ${BLOOD_THIRST.radius} 米光环范围`,
  },
  dazed: {
    name: t`眩晕`,
    kind: 'debuff',
    icon: 'status:stun',
    on: 'soldier',
    from: t`${THORN_TIDE.name}、${SPELLS.Barrage}`,
    tip: t`不能移动，也不能攻击。`,
  },
  sundered: {
    name: t`破甲`,
    kind: 'debuff',
    icon: 'armor',
    on: 'soldier',
    from: HORN_RUSH.name,
    tip: t`护甲 -${STAG_CASTS[STAG_CAST.rush].sunder}，持续 ${STAG_CASTS[STAG_CAST.rush].sunderTime} 秒。`,
  },
} as const;
