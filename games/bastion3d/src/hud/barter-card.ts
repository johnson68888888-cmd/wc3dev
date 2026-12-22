// The command centre and the warehouse trade one resource for the other (sim/barter.ts): one button per direction.

import type { Building } from '../buildings/buildings.ts';
import { BARTER } from '../data/storage.ts';
import { t } from '../i18n/t.ts';
import { barterCheck, barterLot } from '../sim/barter.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { reasonText } from '../sim/reason.ts';
import { report } from './actions.ts';
import type { CardCmd } from './card-cmd.ts';

const NAME = { gold: t`木换金`, wood: t`金换木` } as const;
const FROM = { gold: 'wood', wood: 'gold' } as const;

const barterCmd = (to: keyof typeof FROM): CardCmd => {
  const from = FROM[to];
  const { give, gain } = barterLot(HUMAN, from);
  const need = reasonText(barterCheck(HUMAN, from, to));
  const got = to === 'gold' ? t`${gain} 金` : t`${gain} 木`;
  return {
    act: 'barter',
    icon: to,
    name: NAME[to],
    key: '',
    tip: t`立即换得 ${got}，${BARTER.rate} 比 1。仓库越大，一次换得越多。`,
    run: () => report(command({ t: 'barter', from, to })),
    cost: { gold: 0, wood: 0, [from]: give },
    need,
    disabled: !!need,
    data: { 'data-barter': to },
  };
};

export const trades = (b: Building): boolean => b.def.key === 'cc' || b.def.key === 'warehouse';
export const barterCmds = (): CardCmd[] => [barterCmd('gold'), barterCmd('wood')];
