// Dedicated idle quick-action dock on the right edge of #sel (beside the default building grid):
// 全选士兵 (select all), 提前来袭 (call wave), and 全部修理 (repair all damaged buildings).
import type { JSX } from 'preact';
import { BLD } from '../buildings/buildings.ts';
import { repairQuote } from '../buildings/repair.ts';
import { armySoldiers } from '../input/selection-quick.ts';
import { costText } from '../sim/cost-text.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { callWave, focusGame, repairList, repairSelected, selectAllSoldiers } from './actions.ts';
import { mmss } from './format.ts';
import { hotkey } from './hotkeys.ts';
import { Icon } from './icons/icon.tsx';
import { hideTip, tipHandlers } from './tooltip.tsx';

function garrisonTotal(): number {
  let n = 0;
  for (let i = 0; i < BLD.length; i++) if (BLD[i].alive) n += BLD[i].garN;
  return n;
}

function armySub(field: number, gar: number): string {
  if (field > 0 && gar > 0) return `${field} 野外 · ${gar} 驻守`;
  if (field > 0) return `${field} 名可用`;
  return gar > 0 ? `${gar} 名驻守中` : '暂无士兵';
}

const act = (disabled: boolean, fn: () => void) => (): void => {
  if (disabled) return;
  hideTip();
  fn();
  focusGame();
};

export function IdleDock(): JSX.Element {
  const armyN = armySoldiers().length;
  const garN = garrisonTotal();
  const q = repairQuote(repairList());
  const poor = q.n > 0 && (wallet(HUMAN).gold < q.gold || wallet(HUMAN).wood < q.wood);
  const waveLeft = Math.max(0, G.nextWave - G.time);
  const waveTotal = G.wave === 0 ? G.rules.firstWave : G.rules.waveGap;
  const waveDone = G.wave >= G.rules.waves;
  return (
    <div id="idle-dock" class="idle-dock">
      <button
        type="button"
        class="bev dock-btn"
        data-act="allsol"
        aria-disabled={armyN === 0 ? 'true' : undefined}
        onClick={act(armyN === 0, selectAllSoldiers)}
        {...tipHandlers(() => ({
          rich: {
            title: '全选士兵',
            hotkey: hotkey('selectArmy'),
            need: armyN === 0 ? (garN > 0 ? '所有士兵均在建筑内驻守' : '暂无存活士兵') : undefined,
            lines: [garN > 0 ? `选中地图上全部野外士兵（另有 ${garN} 名在建筑内驻守）` : '选中地图上全部存活的士兵'],
          },
        }))}
      >
        <span class="dock-ic">
          <Icon name="allsol" />
        </span>
        <span class="dock-copy">
          <b>全选士兵</b>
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
            title: '提前来袭',
            hotkey: hotkey('callWave'),
            need: waveDone ? '已到达最终波' : undefined,
            lines: ['立即召唤下一波尸潮'],
          },
        }))}
      >
        <span class="dock-ic">
          <Icon name="callWave" />
        </span>
        <span class="dock-copy">
          <b>提前来袭</b>
          <small>{waveDone ? '终波已至' : `${mmss(Math.ceil(waveLeft))} 后到达`}</small>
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
            title: '全部修理',
            hotkey: hotkey('repair'),
            need: q.n === 0 ? '当前所有建筑完好无损' : undefined,
            lines: q.n > 0 ? [`修理 ${q.n} 处受损建筑（最残的优先），需 ${costText(q)}`] : [],
          },
        }))}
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
