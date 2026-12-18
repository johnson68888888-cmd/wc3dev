// Always-accessible minimap toolbar: alert/base jump and focus/follow camera icons (docs/ui-style/ops.webp) plus
// select-all-soldiers and global repair-all quick actions that stay reachable regardless of current selection.
import type { JSX } from 'preact';
import { controlOn } from '../ai/control-state.ts';
import { BLD } from '../buildings/buildings.ts';
import { damagedBuildings, repairQuote } from '../buildings/repair.ts';
import { selCenter } from '../input/selection.ts';
import { armySoldiers } from '../input/selection-quick.ts';
import { newestAlert } from '../minimap/alerts.ts';
import { following } from '../render/camera-follow.ts';
import { command } from '../sim/commands.ts';
import { costText } from '../sim/cost-text.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { focusGame, report, selectAllSoldiers } from './actions.ts';
import { camHome, focusKey } from './cam-actions.ts';
import { hotkey } from './hotkeys.ts';
import { Icon } from './icons/icon.tsx';
import { pressed, SESSION, tick } from './state.ts';
import { hideTip, tipHandlers } from './tooltip.tsx';

function garrisonTotal(): number {
  let n = 0;
  for (let i = 0; i < BLD.length; i++) if (BLD[i].alive) n += BLD[i].garN;
  return n;
}

function repairAllDamaged(): void {
  const ids = damagedBuildings().map((b) => b.id);
  const all = controlOn();
  report(command(all ? { t: 'repair', ids, all } : { t: 'repair', ids }));
}

const run = (disabled: boolean, fn: () => void) => (): void => {
  if (disabled) return;
  hideTip();
  fn();
  focusGame();
};

function CamOps({ hasSel }: { hasSel: boolean }): JSX.Element {
  const follow = following.value;
  return (
    <>
      <button
        type="button"
        class="bev mops-btn"
        data-act="mini-alert"
        aria-label="警报与基地"
        onClick={run(false, camHome)}
        {...tipHandlers(() => ({
          rich: {
            title: '警报 / 基地',
            hotkey: hotkey('home'),
            lines: [newestAlert(G.time) ? '跳到最新警报位置（无警报时回到指挥中心）' : '将镜头移回指挥中心'],
          },
        }))}
      >
        <Icon name="control:alert" />
      </button>
      <button
        type="button"
        class="bev mops-btn"
        data-act="mini-focus"
        aria-label="镜头定位"
        aria-disabled={!hasSel ? 'true' : undefined}
        aria-pressed={pressed(follow)}
        onClick={(e) => {
          if (!hasSel) return;
          hideTip();
          focusKey(e.shiftKey);
          focusGame();
        }}
        {...tipHandlers(() => ({
          rich: {
            title: '定位选中目标',
            hotkey: hotkey('focusSelection'),
            need: !hasSel ? '当前未选中单位或建筑' : undefined,
            lines: [follow ? '正在跟随选中目标（Shift+点击取消跟随）' : '将镜头移至选中目标（双击或 Shift+点击跟随）'],
          },
        }))}
      >
        <Icon name="control:pilot" />
      </button>
    </>
  );
}

function QuickOps(): JSX.Element {
  const armyN = armySoldiers().length;
  const garN = garrisonTotal();
  const q = repairQuote(damagedBuildings());
  const poor = q.n > 0 && (wallet(HUMAN).gold < q.gold || wallet(HUMAN).wood < q.wood);
  return (
    <>
      <span class="mops-sep" aria-hidden="true" />
      <button
        type="button"
        class="bev mops-btn"
        data-act="mini-allsol"
        aria-label="全选士兵"
        aria-disabled={armyN === 0 ? 'true' : undefined}
        onClick={run(armyN === 0, selectAllSoldiers)}
        {...tipHandlers(() => ({
          rich: {
            title: '全选士兵',
            hotkey: hotkey('selectArmy'),
            need: armyN === 0 ? (garN > 0 ? '所有士兵均在建筑内驻守' : '暂无存活士兵') : undefined,
            lines: [garN > 0 ? `选中地图上全部野外士兵（另有 ${garN} 名在建筑内驻守）` : '选中地图上全部存活的士兵'],
          },
        }))}
      >
        <Icon name="allsol" />
        {armyN > 0 && <span class="num">{armyN}</span>}
      </button>
      <button
        type="button"
        class={poor ? 'bev mops-btn poor' : 'bev mops-btn'}
        data-act="mini-repair"
        aria-label="全部修理"
        aria-disabled={q.n === 0 ? 'true' : undefined}
        onClick={run(q.n === 0, repairAllDamaged)}
        {...tipHandlers(() => ({
          rich: {
            title: '全部修理',
            hotkey: hotkey('repair'),
            need: q.n === 0 ? '当前所有建筑完好无损' : undefined,
            lines: q.n > 0 ? [`修理全部 ${q.n} 处受损建筑（最残的优先），需 ${costText(q)}`] : [],
          },
        }))}
      >
        <Icon name="repair" />
        {q.n > 0 && <span class="num">{q.n}</span>}
      </button>
    </>
  );
}

export function MiniOps(): JSX.Element | null {
  tick.value;
  if (!G.founded || G.over) return null;
  return (
    <div id="mini-ops" role="toolbar" aria-label="小地图与快捷操作">
      <CamOps hasSel={selCenter() !== null} />
      {!SESSION.replay && <QuickOps />}
    </div>
  );
}
