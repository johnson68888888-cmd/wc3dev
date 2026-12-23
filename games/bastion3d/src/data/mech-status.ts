// What a machine of the player's may show: no current, switched off, driven past its pace (sky/grid.ts).
import { t } from '../i18n/t.ts';
import { OVERLOAD } from './sky-grid.ts';

export const MECH_STATUS = {
  unpowered: {
    name: t`缺电`,
    tip: t`电力不够分，机器停着`,
    kind: 'debuff',
    from: t`耗电超过发电`,
    cure: t`多建发电设施，或停用别的机械设施`,
    icon: 'status:unpowered',
    on: 'building',
  },
  switchedOff: {
    name: t`已停用`,
    tip: t`不工作，也不耗电`,
    kind: 'debuff',
    from: t`停用命令`,
    cure: t`启用`,
    icon: 'status:switchedOff',
    on: 'building',
  },
  overdrive: {
    name: t`超载`,
    tip: t`攻速提高 ${Math.round((OVERLOAD.rush - 1) * 100)}%`,
    kind: 'buff',
    from: t`${OVERLOAD.r} 米内的超载装置`,
    icon: 'status:overdrive',
    on: 'building',
  },
} as const;
