// Dedicated idle quick-action dock on the right edge of #sel (beside the default building grid):
// 全选士兵 (select all), 提前来袭 (call wave), and 全部修理 (repair all damaged buildings).
import type { JSX } from 'preact';
import { costText } from '../cost-text.ts';
import { FIRST_WAVE, WAVE_GAP, WAVES } from '../data/game.ts';
import { G } from '../game-state.ts';
import { repairQuote } from '../repair.ts';
import { armySoldiers } from '../selection-quick.ts';
import { callWave, repairList, repairSelected, selectAllSoldiers } from './actions.ts';
import { hotkey } from './hotkeys.ts';
import { Icon } from './icons/icon.tsx';
import { hideTip, tipHandlers, tipOf } from './tooltip.tsx';

export function IdleDock(): JSX.Element {
  const armyN = armySoldiers().length;
  const q = repairQuote(repairList());
  const poor = q.n > 0 && (G.gold < q.gold || G.wood < q.wood);
  const waveLeft = Math.max(0, G.nextWave - G.time);
  const waveTotal = G.wave === 0 ? FIRST_WAVE : WAVE_GAP;
  const waveDone = G.wave >= WAVES;
  return (
    <div id="idle-dock" class="idle-dock">
      <button
        type="button"
        class="bev dock-btn"
        data-act="allsol"
        disabled={armyN === 0}
        onClick={() => {
          hideTip();
          selectAllSoldiers();
        }}
        {...tipHandlers(tipOf('全选士兵', hotkey('selectArmy'), () => ['选中地图上全部存活的士兵']))}
      >
        <span class="dock-ic">
          <Icon name="allsol" />
        </span>
        <span class="dock-copy">
          <b>全选士兵</b>
          <small>{armyN > 0 ? `${armyN} 名可用` : '暂无士兵'}</small>
        </span>
        <span class="k">{hotkey('selectArmy')}</span>
      </button>

      <button
        type="button"
        class="bev dock-btn"
        data-act="wave"
        disabled={waveDone}
        onClick={() => {
          hideTip();
          callWave();
        }}
        {...tipHandlers(tipOf('提前来袭', hotkey('callWave'), () => ['立即召唤下一波尸潮']))}
      >
        <span class="dock-ic">
          <Icon name="callWave" />
        </span>
        <span class="dock-copy">
          <b>提前来袭</b>
          <small>{waveDone ? '终波已至' : `${Math.ceil(waveLeft)}s 后到达`}</small>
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
        disabled={q.n === 0}
        onClick={() => {
          hideTip();
          repairSelected();
        }}
        {...tipHandlers(
          tipOf('全部修理', hotkey('repair'), () => [
            q.n > 0 ? `修理 ${q.n} 处受损建筑（最残的优先），需 ${costText(q)}` : '当前所有建筑完好无损',
          ]),
        )}
      >
        <span class="dock-ic">
          <Icon name="repair" />
        </span>
        <span class="dock-copy">
          <b>全部修理</b>
          <small>{q.n > 0 ? `${q.n} 处 · ${costText(q)}` : '建筑完好'}</small>
        </span>
        <span class="k">{hotkey('repair')}</span>
      </button>
    </div>
  );
}
