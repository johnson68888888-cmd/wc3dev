// A compact non-modal inventory row. Costs are visible before each order, never inferred from a stale selection.

import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { GEAR_SLOTS, SLOT_NAME } from '../data/affixes.ts';
import { UPGRADE } from '../data/forge.ts';
import { upTier } from '../gear/gear.ts';
import { track } from '../gear/upgrade.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { report } from './actions.ts';
import { advice, betterCount, spares } from './ready-actions.ts';
import { wearBetter } from './slot-quick.ts';
import { tick } from './state.ts';

function ReadyRow(): JSX.Element {
  tick.value;
  const up = advice();
  const slots = spares();
  const n = betterCount();
  const melt = () => {
    const current = spares();
    if (current.join() !== slots.join()) return;
    for (const slot of current) {
      const err = command({ t: 'salvage', slot });
      if (err) return report(err);
    }
    report('');
  };
  const upgrade = () => {
    if (advice() === up) report(command({ t: 'gearUp', slot: up }));
  };
  return (
    <aside class="workshop ready-row">
      <strong>整备</strong>
      <button type="button" onClick={wearBetter} disabled={!n}>
        换上更好的<small>{n} 件可提升 · 旧装入包</small>
      </button>
      <button type="button" data-spares="" onClick={melt} disabled={!slots.length}>
        分解多余<small>{slots.length} 件无提升蓝装及以下</small>
      </button>
      <button type="button" data-advice="" onClick={upgrade} disabled={up < 0}>
        强化建议
        <small>
          {up < 0 ? '暂无可强化部位' : `${SLOT_NAME[GEAR_SLOTS[up]]} +1 · ${UPGRADE.cost[track()[up]].scrap} 精铁`}
        </small>
      </button>
      <button type="button" data-gain="" onClick={() => report(command({ t: 'sortBag', gain: true }))}>
        按提升排序<small>高 → 低</small>
      </button>
    </aside>
  );
}
export function ReadyButton(): JSX.Element {
  tick.value;
  const [open, toggle] = useState(false);
  const [read, seen] = useState(0);
  const dawn = G.wave > 0 && !G.night && read !== G.wave;
  return (
    <>
      <button
        type="button"
        data-ready=""
        class={dawn ? 'prepare lit' : 'prepare'}
        aria-expanded={open}
        onClick={() => {
          toggle(!open);
          seen(G.wave);
        }}
      >
        背包
      </button>
      {open && <ReadyRow />}
    </>
  );
}

/** A gear's forge upgrade, bottom left of its slot, coloured and glowing by upTier; it pops when the level rises. */
export function UpLabel({ up, active }: { up: number; active: number }): JSX.Element {
  return (
    <span key={up} class="upl num" data-t={upTier(up)}>
      +{active}
      {active < up && <small>/{up}</small>}
    </span>
  );
}
