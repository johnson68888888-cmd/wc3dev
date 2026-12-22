// Dedicated idle quick-action dock on the right edge of #sel (beside the default building grid):
// 全选士兵 (select all), 提前来袭 (call wave), and 全部修理 (repair all damaged buildings).

import type { JSX } from 'preact';
import { repairQuote } from '../buildings/repair.ts';
import { waveIntervalSeconds, waveLimit } from '../data/rules.ts';
import { t } from '../i18n/t.ts';
import { armySoldiers } from '../input/selection-quick.ts';
import { costText } from '../sim/cost-text.ts';
import { G } from '../sim/game-state.ts';
import { callWave, repairList, repairSelected, selectAllSoldiers } from './actions.ts';
import { mmss } from './format.ts';
import { hotkey } from './hotkeys.ts';
import { Icon } from './icons/icon.tsx';
import { quickAct as act, armyTip, cannotPay, garrisonTotal } from './quick-ops.ts';
import { tipHandlers } from './tooltip.tsx';

function armySub(field: number, gar: number): string {
  if (field > 0 && gar > 0) return t`${field} 野外 · ${gar} 驻守`;
  if (field > 0) return t`${field} 名可用`;
  return gar > 0 ? t`${gar} 名驻守中` : t`暂无士兵`;
}

export function IdleDock(): JSX.Element {
  const armyN = armySoldiers().length;
  const garN = garrisonTotal();
  const q = repairQuote(repairList());
  const poor = cannotPay(q);
  const waveLeft = Math.max(0, G.nextWave - G.time);
  const waveTotal = waveIntervalSeconds(G.rules, G.wave);
  const waveDone = G.wave >= waveLimit(G.rules);
  return (
    <div id="idle-dock" class="idle-dock">
      <button
        type="button"
        class="bev dock-btn"
        data-act="allsol"
        aria-disabled={armyN === 0 ? 'true' : undefined}
        onClick={act(armyN === 0, selectAllSoldiers)}
        {...tipHandlers(() => armyTip(armyN, garN))}
      >
        <span class="dock-ic">
          <Icon name="allsol" />
        </span>
        <span class="dock-copy">
          <b>{t`全选士兵`}</b>
          <small>{armySub(armyN, garN)}</small>
        </span>
        <span class="k">{hotkey('selectArmy')}</span>
      </button>

      <button
        type="button"
        class="bev dock-btn"
        data-act="wave"
        aria-disabled={waveDone ? 'true' : undefined}
        onClick={act(waveDone, callWave)}
        {...tipHandlers(() => ({
          rich: {
            title: t`提前来袭`,
            hotkey: hotkey('callWave'),
            need: waveDone ? t`已到达最终波` : undefined,
            lines: [t`立即召唤下一波尸潮`],
          },
        }))}
      >
        <span class="dock-ic">
          <Icon name="callWave" />
        </span>
        <span class="dock-copy">
          <b>{t`提前来袭`}</b>
          <small>{waveDone ? t`终波已至` : t`${mmss(Math.ceil(waveLeft))} 后到达`}</small>
        </span>
        <span class="k">{hotkey('callWave')}</span>
        {!waveDone && (
          <i
            class="dock-prog"
            style={{ width: `${Math.min(100, Math.max(0, (1 - waveLeft / waveTotal) * 100)).toFixed(1)}%` }}
          />
        )}
      </button>

      <button
        type="button"
        class={poor ? 'bev dock-btn poor' : 'bev dock-btn'}
        data-act="repairall"
        aria-disabled={q.n === 0 ? 'true' : undefined}
        onClick={act(q.n === 0, repairSelected)}
        {...tipHandlers(() => ({
          rich: {
            title: t`全部修理`,
            hotkey: hotkey('repair'),
            need: q.n === 0 ? t`当前所有建筑完好无损` : undefined,
            lines: q.n > 0 ? [t`修理 ${q.n} 处受损建筑（最残的优先），需 ${costText(q)}`] : [],
          },
        }))}
      >
        <span class="dock-ic">
          <Icon name="repair" />
        </span>
        <span class="dock-copy">
          <b>{t`全部修理`}</b>
          <small>{q.n > 0 ? t`${q.n} 处 · ${costText(q)}` : t`建筑完好`}</small>
        </span>
        <span class="k">{hotkey('repair')}</span>
      </button>
    </div>
  );
}
