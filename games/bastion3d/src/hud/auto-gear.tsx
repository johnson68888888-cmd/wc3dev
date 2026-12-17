// Draft options remain private until one validated, replayable command is accepted.
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { setPref } from '../app/prefs.ts';
import { GEAR_AUTO as A, LOOT } from '../data/loot.ts';
import { QUALITY } from '../data/quality.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { report } from './actions.ts';
import { exitWorkshop, ForgePanel } from './forge-panel.tsx';
import { Icon } from './icons/icon.tsx';
import { tick } from './state.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';

function setup() {
  const o = G.loot.options;
  return {
    ...o,
    pick: !!o.radius,
    radius: o.radius || A.radii[0],
    salvage: G.loot.auto >= 0,
    q: G.loot.auto >= 0 ? G.loot.auto : 1,
    up: !!o.cap,
    cap: o.cap || A.caps[2],
  };
}
export function AutoGear(): JSX.Element {
  tick.value;
  const [d, set] = useState(setup);
  function apply() {
    const q = d.salvage ? d.q : -1;
    const reason = command({
      t: 'lootAuto',
      q,
      options: { radius: d.pick ? d.radius : 0, cap: d.up ? d.cap : 0, reserve: d.reserve, priority: d.priority },
    });
    if (reason) return report(reason);
    setPref('pickupSalvage', q);
    exitWorkshop();
  }
  const toggle = (key: 'pick' | 'salvage' | 'up', label: string, desc: string) => (
    <label {...tipHandlers(tipOf(label, undefined, () => [desc]))}>
      <input type="checkbox" data-auto={key} checked={d[key]} onChange={() => set({ ...d, [key]: !d[key] })} />
      {label}
    </label>
  );
  const menu = (
    key: 'radius' | 'cap' | 'q' | 'reserve' | 'priority',
    name: string,
    values: readonly number[],
    off: boolean,
    text: (v: number) => string,
  ) => (
    <select
      aria-label={name}
      disabled={off}
      value={d[key]}
      onChange={(e) => set({ ...d, [key]: Number(e.currentTarget.value) })}
    >
      {values.map((v) => (
        <option key={v} value={v}>
          {text(v)}
        </option>
      ))}
    </select>
  );
  return (
    <ForgePanel title="自动设置">
      <div class="anvil-row">
        {toggle('pick', '自动拾取', '只捡身边掉落，不追赶，不捡主动丢下的装备。')}
        {menu('radius', '拾取距离', A.radii, !d.pick, (n) => `${n} 米`)}
      </div>
      <div class="anvil-row">
        {toggle('salvage', '拾取即分解', '手动和自动拾取均生效，保护锁定、铭刻中和特殊装备。新开局沿用。')}
        {menu(
          'q',
          '分解品质',
          QUALITY.slice(0, LOOT.autoMax + 1).map((_, i) => i),
          !d.salvage,
          (n) => `≤ ${QUALITY[n].name}`,
        )}
      </div>
      <div class="anvil-row">
        {toggle('up', '自动强化', '只强化穿戴部位，达到品质上限或精铁保留量即停。')}
        {menu('cap', '强化上限', A.caps, !d.up, (n) => `上限 +${n}`)}
      </div>
      <div class="anvil-row">
        {menu(
          'priority',
          '强化顺序',
          A.priorities.map((_, i) => i),
          !d.up,
          (n) => A.priorities[n],
        )}
        <Icon name="mat:scrap" />
        {menu('reserve', '精铁保留', A.reserves, !d.up, (n) => `保留 ${n}`)}
      </div>
      <div class="anvil-row">
        <small>{d.up ? `可用精铁 ${Math.max(0, G.mats.scrap - d.reserve)}` : '自动强化关闭'}</small>
        <button type="button" onClick={() => set(setup())}>
          撤销
        </button>
        <button type="button" data-auto-save="" onClick={apply}>
          保存
        </button>
      </div>
    </ForgePanel>
  );
}
