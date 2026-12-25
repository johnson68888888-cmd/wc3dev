// What the horde's elites leave on a soldier, as rows of the status table (status.ts).
import { t } from '../i18n/t.ts';
import { HOST_AILMENT } from './host-blows.ts';
import { ELITE_PASSIVE } from './host-skills.ts';

export const HOST_STATUS = {
  bleeding: {
    name: t`流血`,
    kind: 'debuff',
    icon: 'bloodlust',
    on: 'soldier',
    from: t`双首猎爵`,
    tip: t`持续失血 ${ELITE_PASSIVE.bleedTime} 秒，并引来猎爵加速追击。`,
  },
  hushed: {
    name: t`沉默`,
    kind: 'debuff',
    icon: 'status:stun',
    on: 'soldier',
    from: t`裂音女妖`,
    tip: t`英雄不能放技能，牧师不能治疗。`,
  },
  slowed: {
    name: t`震慑`,
    kind: 'debuff',
    icon: 'status:slow',
    on: 'soldier',
    from: t`敌人的声浪和冲击`,
    tip: t`移动速度 -${Math.round((1 - HOST_AILMENT.bind) * 100)}%。`,
  },
} as const;
