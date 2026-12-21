// Instant-apply automation settings for pickup, auto-salvage (synced with Settings) and auto-upgrade.
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { setPref } from '../app/prefs.ts';
import { MATS } from '../data/forge.ts';
import { GEAR_AUTO as A, LOOT } from '../data/loot.ts';
import { QUALITY } from '../data/quality.ts';
import { t } from '../i18n/t.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import type { GearOptions } from '../sim/loot-state.ts';
import { report } from './actions.ts';
import { ForgePanel } from './forge-panel.tsx';
import { Icon } from './icons/icon.tsx';
import { matUse } from './material-shelf.tsx';
import { tick } from './state.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';

type Remembered = { radius: number; q: number; cap: number };

function initialRemembered(): Remembered {
  const o = G.loot.options;
  return {
    radius: o.radius || A.radii[0],
    q: G.loot.auto >= 0 ? G.loot.auto : 1,
    cap: o.cap || A.caps[2],
  };
}

function commitAuto(q: number, options: GearOptions): void {
  const reason = command({ t: 'lootAuto', q, options });
  report(reason);
  if (!reason) setPref('pickupSalvage', q);
}

const AutoToggle = (p: {
  id: 'pick' | 'salvage' | 'up';
  label: string;
  desc: string;
  on: boolean;
  change: () => void;
}): JSX.Element => (
  <label {...tipHandlers(tipOf(p.label, undefined, () => [p.desc]))}>
    <input type="checkbox" data-auto={p.id} checked={p.on} onChange={p.change} />
    {p.label}
  </label>
);

const AutoMenu = (p: {
  name: string;
  values: readonly number[];
  value: number;
  off: boolean;
  text: (v: number) => string;
  change: (v: number) => void;
}): JSX.Element => (
  <select
    aria-label={p.name}
    disabled={p.off}
    value={p.value}
    onChange={(e) => p.change(Number(e.currentTarget.value))}
    {...tipHandlers(tipOf(p.name, undefined, () => [p.off ? t`开启左侧开关后可调整` : t`修改后立即生效`]))}
  >
    {p.values.map((v) => (
      <option key={v} value={v}>
        {p.text(v)}
      </option>
    ))}
  </select>
);

const SALVAGE_QS = QUALITY.slice(0, LOOT.autoMax + 1).map((_, i) => i);
const PRIORITIES = A.priorities.map((_, i) => i);

function AutoUpgradeRows({
  o,
  cap,
  up,
  setOpt,
  onCap,
}: {
  o: GearOptions;
  cap: number;
  up: boolean;
  setOpt: (patch: Partial<GearOptions>) => void;
  onCap: (v: number) => void;
}): JSX.Element {
  return (
    <>
      <div class="anvil-row">
        <AutoToggle
          id="up"
          label={t`自动强化`}
          desc={t`只强化穿戴部位，达到品质上限或精铁保留量即停。`}
          on={up}
          change={() => setOpt({ cap: up ? 0 : cap })}
        />
        <AutoMenu name={t`强化上限`} values={A.caps} value={cap} off={!up} text={(n) => t`上限 +${n}`} change={onCap} />
      </div>
      <div class="anvil-row">
        <AutoMenu
          name={t`强化顺序`}
          values={PRIORITIES}
          value={o.priority}
          off={!up}
          text={(n) => A.priorities[n]}
          change={(v) => setOpt({ priority: v })}
        />
        <span {...tipHandlers(tipOf(MATS.scrap, undefined, () => [matUse('scrap'), t`库存 ${G.mats.scrap}`]))}>
          <Icon name="mat:scrap" />
        </span>
        <AutoMenu
          name={t`精铁保留`}
          values={A.reserves}
          value={o.reserve}
          off={!up}
          text={(n) => t`保留 ${n}`}
          change={(v) => setOpt({ reserve: v })}
        />
      </div>
    </>
  );
}

export function AutoGear(): JSX.Element {
  tick.value;
  const [mem, setMem] = useState(initialRemembered);
  const o = G.loot.options;
  const pick = o.radius > 0;
  const salvage = G.loot.auto >= 0;
  const up = o.cap > 0;
  const radius = o.radius || mem.radius;
  const q = salvage ? G.loot.auto : mem.q;
  const cap = o.cap || mem.cap;
  const setOpt = (patch: Partial<GearOptions>, nextQ = G.loot.auto): void => commitAuto(nextQ, { ...o, ...patch });
  const pickMem = <K extends keyof Remembered>(k: K, v: number, patch: Partial<GearOptions>, nextQ?: number): void => {
    setMem((m) => ({ ...m, [k]: v }));
    setOpt(patch, nextQ);
  };
  return (
    <ForgePanel title={t`自动设置`}>
      <div class="anvil-row">
        <AutoToggle
          id="pick"
          label={t`自动拾取`}
          desc={t`只捡身边掉落，不追赶，不捡主动丢下的装备。`}
          on={pick}
          change={() => setOpt({ radius: pick ? 0 : radius })}
        />
        <AutoMenu
          name={t`拾取距离`}
          values={A.radii}
          value={radius}
          off={!pick}
          text={(n) => t`${n} 米`}
          change={(v) => pickMem('radius', v, { radius: v })}
        />
      </div>
      <div class="anvil-row">
        <AutoToggle
          id="salvage"
          label={t`拾取即分解`}
          desc={t`手动和自动拾取均生效，与系统设置同步，新开局沿用。`}
          on={salvage}
          change={() => setOpt({}, salvage ? -1 : q)}
        />
        <AutoMenu
          name={t`分解品质`}
          values={SALVAGE_QS}
          value={q}
          off={!salvage}
          text={(n) => `≤ ${QUALITY[n].name}`}
          change={(v) => pickMem('q', v, {}, v)}
        />
      </div>
      <AutoUpgradeRows o={o} cap={cap} up={up} setOpt={setOpt} onCap={(v) => pickMem('cap', v, { cap: v })} />
      <div class="anvil-row">
        <small>{up ? t`可用精铁 ${Math.max(0, G.mats.scrap - o.reserve)}` : t`自动强化关闭`}</small>
        <small>{t`即时生效 · 与设置页同步`}</small>
      </div>
    </ForgePanel>
  );
}
