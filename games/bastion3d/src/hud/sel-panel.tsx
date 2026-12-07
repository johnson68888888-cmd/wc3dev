// Selection panel (the console's middle): portrait and details of the selected building, soldiers or zombie, else
// the game title and how to play. Actions live on the command card.
import type { JSX } from 'preact';
import type { Building } from '../buildings.ts';
import { input } from '../camera.ts';
import { ECO_TICK } from '../data/game.ts';
import { UDEF } from '../data/units.ts';
import { sel } from '../selection.ts';
import { maxLevel, statLine } from '../upgrade.ts';
import { buildingInfo } from './describe.ts';
import { GroupBar } from './group-bar.tsx';
import { buildHelp } from './hotkeys.ts';
import { Icon } from './icons.tsx';
import { HpLine, Portrait } from './parts.tsx';
import { tick } from './state.ts';
import { selectedZombie, UnitsPanel } from './unit-panel.tsx';

function buildingText(b: Building): string {
  const d = b.def;
  if (!b.done) return `建造中 ${Math.floor(b.prog * 100)}%`;
  let text = buildingInfo(d);
  if (b.st.range) text = `${statLine(b.st)}。`;
  else if (d.key === 'saw') text = `范围内树木 ${b.trees.length} 棵 → 每 ${ECO_TICK} 秒 +${b.woodRate} 木`;
  else if (d.key === 'barracks')
    text = b.queue.length
      ? `训练${UDEF[b.queue[0]].name}（${Math.floor(b.qt)}/${UDEF[b.queue[0]].bt} 秒）`
      : '右键地面设置集结点';
  return b.rep > 0 ? `修理中… ${text}` : text;
}

/** Barracks training queue: one icon per soldier, the first with its progress. */
function Queue({ b }: { b: Building }): JSX.Element | null {
  if (!b.queue.length) return null;
  const f = b.qt / UDEF[b.queue[0]].bt;
  return (
    <div class="queue">
      {b.queue.map((k, i) => (
        // the queue position is the identity
        <span key={i} class="well">
          <Icon name={k} />
          {i === 0 && <i class="bar" style={{ width: `${(f * 100).toFixed(0)}%` }} />}
        </span>
      ))}
    </div>
  );
}

function BuildingPanel({ b }: { b: Building }): JSX.Element {
  const top = maxLevel(b.def.key);
  return (
    <Portrait icon={b.def.key}>
      <h3>
        {b.def.name}
        {top > 1 && (
          <small class="lv">
            {b.lv} / {top} 级
          </small>
        )}
      </h3>
      <HpLine hp={b.hp} mhp={b.mhp} />
      <div class="sub">{buildingText(b)}</div>
      <Queue b={b} />
    </Portrait>
  );
}

function IdlePanel(): JSX.Element {
  const how = input.pointer.touch
    ? '点选单位或建筑，单指拖动平移，双指缩放 / 旋转，长按地面下令。'
    : `左键选择，拖动框选，右键移动或攻击。${buildHelp}。`;
  return (
    <Portrait icon="cc">
      <h3 class="title">尸潮孤城</h3>
      <div class="sub">{how}</div>
    </Portrait>
  );
}

export function SelPanel(): JSX.Element {
  tick.value;
  const units = [...sel.units].filter((s) => s.alive);
  const b = sel.b?.alive ? sel.b : null;
  const body = b ? <BuildingPanel b={b} /> : units.length ? <UnitsPanel units={units} /> : null;
  return (
    <div id="sel" class="well">
      <GroupBar />
      {body ?? selectedZombie() ?? <IdlePanel />}
    </div>
  );
}
