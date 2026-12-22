// Message-log reconnaissance tab. Previous sightings jump to a remembered point, never a live entity.
import type { JSX } from 'preact';
import { patrolPoint } from '../ai/recon.ts';
import { BLD } from '../buildings/buildings.ts';
import { inspectable } from '../buildings/scout.ts';
import { BDEF } from '../data/buildings.ts';
import type { Sighting } from '../data/recon.ts';
import { t, tr } from '../i18n/t.ts';
import { sel } from '../input/selection.ts';
import { camFocus } from '../render/camera.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { focusGame, report } from './actions.ts';
import { mmss } from './format.ts';
import { industryProgress } from './horde-progress.ts';
import { msg, SESSION, tick } from './state.ts';

const bearings = [t`北`, t`东北`, t`东`, t`东南`, t`南`, t`西南`, t`西`, t`西北`];
function dispatch(i: number): void {
  const team = [...sel.units].filter((u) => u.alive && !u.dying);
  if (!team.length) {
    msg(t`先选中外出侦察的士兵`);
    return;
  }
  const ids = team.map((u) => u.id);
  const out = command({ t: 'order', ids, kind: 'move', ...patrolPoint(i) });
  if (out) {
    report(out);
    return;
  }
  const { x, z } = team[0];
  const back = command({ t: 'order', ids, kind: 'move', queued: true, x, z });
  if (back) report(back);
  else msg(t`已向${bearings[i]}方侦察，抵达后返回出发点`, 'good');
  focusGame();
}
function description(r: Sighting): string {
  const b = BLD[r.id];
  if (b?.alive && inspectable(b)) {
    const task = industryProgress(b);
    if (task) return t`${task.title} ${task.pct}%`;
    return b.done ? t`视野内` : t`建造中`;
  }
  if (r.stage >= 2) return t`上次培育 ${r.pct}%`;
  return t`上次发现`;
}
export function ScoutLog(): JSX.Element {
  tick.value;
  const lines = [...(G.siege.intel ?? [])].sort((a, b) => b.stage - a.stage || b.time - a.time);
  return (
    <div class="scout-log">
      {!SESSION.replay && (
        <>
          <div class="ml">{t`选兵后向指定方向往返侦察，途中可能遇敌。`}</div>
          <div class="scout-directions">
            {bearings.map((name, i) => (
              <button type="button" class="bev" key={name} onClick={() => dispatch(i)}>
                {name}
              </button>
            ))}
          </div>
        </>
      )}
      <div class="ml">{t`侦察记录 · 点击定位，失去视野后进度不再更新`}</div>
      {lines.map((r) => (
        <button
          key={r.id}
          type="button"
          class={`ml jump ${r.stage >= 2 ? 'warn' : ''}`}
          onClick={() => {
            camFocus(r.x, r.z);
            focusGame();
          }}
        >
          <small class="num">{mmss(r.time)}</small>
          {tr(BDEF[r.key].name)} · {description(r)}
        </button>
      ))}
      {!lines.length && <div class="ml">{t`暂无情报。沿来袭方向寻找尸巢和培育建筑。`}</div>}
    </div>
  );
}
