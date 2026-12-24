// What a calamity may show in the selection panel: how many of its kin strengthen it, and its rage for a fallen one.
import { t } from '../i18n/t.ts';
import { BOND } from './calamity-war.ts';

const pct = (k: number): number => Math.round(k * 100);
const FROM = t`五大灾厄`;
export const CALAMITY_STATUS = {
  resonance: {
    name: t`灾厄共鸣`,
    tip: t`场上每多一位活着的灾厄，伤害 +${pct(BOND.might)}%，受到的伤害 -${pct(BOND.hide)}%。`,
    kind: 'aura',
    icon: 'status:dmg2x',
    on: 'soldier',
    from: FROM,
  },
  grudge: {
    name: t`遗怒`,
    tip: t`移动加快 ${pct(BOND.haste)}%，大招剩余冷却减半。`,
    kind: 'buff',
    icon: 'bloodlust',
    on: 'soldier',
    from: t`另一位灾厄阵亡`,
  },
} as const;
