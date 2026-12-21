// Siege defences share the ordinary building table and upgrade rules.
import { t } from '../i18n/t.ts';

export const DEFENSE_TABLE = {
  gate: {
    name: t`城门`,
    sight: 6,
    w: 3,
    depth: 1,
    hp: 1500,
    armor: 2,
    gold: 100,
    wood: 60,
    bt: 18,
    wall: true,
    terr: 0,
    h: 2.4,
    requires: ['barracks'],
    note: t`我方可过，敌人当墙。按住拖动定方向，两端接墙自动对齐。`,
  },
  frost: {
    name: t`寒霜塔`,
    sight: 20,
    w: 2,
    hp: 650,
    gold: 150,
    wood: 80,
    bt: 14,
    terr: 11,
    h: 4.6,
    requires: ['barracks'],
    range: 17,
    dmg: 24,
    atkType: 'magic',
    rate: 1.6,
    splash: 1.5,
    note: t`命中减速 30%，持续 2 秒。升级凛冬后减速 40%。`,
  },
} as const;
