// Shared parts of the quick-action buttons in the idle dock and the minimap toolbar: counts, click wrapper, tooltips.
import { BLD } from '../buildings/buildings.ts';
import type { Cost } from '../data/buildings.ts';
import { t } from '../i18n/t.ts';
import { HUMAN } from '../sim/faction.ts';
import { wallet } from '../sim/game-state.ts';
import { focusGame } from './actions.ts';
import { hotkey } from './hotkeys.ts';
import { hideTip, type TipContent } from './tooltip.tsx';

/** Soldiers garrisoned in living buildings. */
export function garrisonTotal(): number {
  let n = 0;
  for (let i = 0; i < BLD.length; i++) if (BLD[i].alive) n += BLD[i].garN;
  return n;
}

/** Click handler of a quick button: does nothing while disabled, else closes the tooltip, runs and refocuses. */
export function quickAct(disabled: boolean, fn: () => void): () => void {
  return (): void => {
    if (disabled) return;
    hideTip();
    fn();
    focusGame();
  };
}

/** The player cannot pay this repair quote right now. */
export const cannotPay = (q: Cost & { n: number }): boolean =>
  q.n > 0 && (wallet(HUMAN).gold < q.gold || wallet(HUMAN).wood < q.wood);

/** Tooltip of 全选士兵 with `armyN` soldiers in the field and `garN` garrisoned. */
export function armyTip(armyN: number, garN: number): TipContent {
  return {
    rich: {
      title: t`全选士兵`,
      hotkey: hotkey('selectArmy'),
      need: armyN === 0 ? (garN > 0 ? t`所有士兵均在建筑内驻守` : t`暂无存活士兵`) : undefined,
      lines: [garN > 0 ? t`选中地图上全部野外士兵（另有 ${garN} 名在建筑内驻守）` : t`选中地图上全部存活的士兵`],
    },
  };
}
