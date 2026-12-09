// Selection panel (the console's middle): portrait and details of the selected buildings, soldiers or zombie, else
// the game title and how to play. Actions live on the command card.
import type { JSX } from 'preact';
import { sawDryText } from '../alerts.ts';
import type { Building } from '../buildings.ts';
import { input } from '../camera.ts';
import { costText } from '../cost-text.ts';
import { ECO_TICK } from '../data/game.ts';
import { UDEF } from '../data/units.ts';
import { sel } from '../selection.ts';
import { trainCost } from '../train.ts';
import type { Soldier } from '../units.ts';
import { maxLevel, statLine } from '../upgrade.ts';
import { cancelTrainAt, selectBuilding } from './actions.ts';
import { buildingInfo } from './describe.ts';
import { GroupBar } from './group-bar.tsx';
import { buildHelp, cameraHelpLines } from './hotkeys.ts';
import { Icon } from './icons/icon.tsx';
import { HpLine, Portrait } from './parts.tsx';
import { tick } from './state.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';
import { type Cell, GroupPanel, selectedZombie, UnitsPanel } from './unit-panel.tsx';

function rallyText(b: Building): string {
  if (b.rallyUnit !== null) return '集结：跟随友军（阵亡后回到原集结点），右键地面或友军改动';
  return b.rally ? '集结点已设（旗标），右键地面或友军改动' : '右键地面或友军设置集结点';
}

function buildingText(b: Building): string {
  const d = b.def;
  if (!b.done) return `建造中 ${Math.floor(b.prog * 100)}%`;
  let text = buildingInfo(d);
  if (b.st.range) text = `${statLine(b.st)}。`;
  else if (d.key === 'saw')
    text = b.woodRate
      ? `范围内树木 ${b.trees.length} 棵 → 每 ${ECO_TICK} 秒 +${b.woodRate} 木`
      : `林地已枯竭，不再产出木材。${sawDryText()}`;
  else if (d.trains)
    text = b.queue.length
      ? `训练${UDEF[b.queue[0]].name}（${Math.floor(b.qt)}/${UDEF[b.queue[0]].bt} 秒）`
      : rallyText(b);
  return b.rep > 0 ? `修理中… ${text}` : text;
}

/** Training queue (barracks, altar): one icon per soldier, the first with its progress. */
function Queue({ b }: { b: Building }): JSX.Element | null {
  if (!b.queue.length) return null;
  const f = b.qt / UDEF[b.queue[0]].bt;
  return (
    <div class="queue">
      {b.queue.map((k, i) => (
        // the queue position is the identity
        <button
          type="button"
          key={i}
          class="well"
          data-queue={i}
          {...tipHandlers(
            tipOf(`取消${UDEF[k].name}`, undefined, () => [`返还 ${costText(trainCost(UDEF[k]), true)}`]),
          )}
          onClick={() => cancelTrainAt(b, i)}
          onContextMenu={(e) => {
            e.preventDefault();
            cancelTrainAt(b, i);
          }}
        >
          <Icon name={k} frame="unit" />
          {i === 0 && <i class="bar" style={{ width: `${(f * 100).toFixed(0)}%` }} />}
        </button>
      ))}
    </div>
  );
}

function BuildingPanel({ b }: { b: Building }): JSX.Element {
  const top = maxLevel(b.def.key);
  return (
    <Portrait icon={b.def.key} frame="building">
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
      <Garrison b={b} />
    </Portrait>
  );
}

/** One pip per garrison slot, the first garN lit (garrison.ts). */
function Garrison({ b }: { b: Building }): JSX.Element | null {
  const n = b.def.garrison ?? 0;
  if (!n) return null;
  return (
    <div
      class="garrison"
      {...tipHandlers(tipOf(`驻守 ${b.garN} / ${n}`, undefined, () => ['右键建筑让选中的士兵进驻']))}
    >
      {Array.from({ length: n }, (_, i) => (
        <i key={i} class={i < b.garN ? 'on' : undefined} />
      ))}
    </div>
  );
}

function IdlePanel(): JSX.Element {
  const how = input.pointer.touch
    ? '点选单位或建筑，单指拖动平移，双指缩放 / 旋转，长按地面下令。'
    : `左键选择，拖动框选，右键移动或攻击。${buildHelp()}。`;
  return (
    <Portrait icon="cc">
      <h3 class="title">尸潮孤城</h3>
      <div class="sub">{how}</div>
      {!input.pointer.touch && (
        <ul class="keys">
          {cameraHelpLines().map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      )}
    </Portrait>
  );
}

const buildingCells = new WeakMap<Building, Cell>();
const cellList: Cell[] = [];
const aliveUnits: Soldier[] = [];
const aliveBs: Building[] = [];

/** The building's grid cell, built once (one `pick` closure); def, health and queue badge are refreshed per tick
 *  (walls upgrade in place, so the def can change). */
function buildingCell(b: Building): Cell {
  let c = buildingCells.get(b);
  if (!c) {
    c = {
      id: b.id,
      def: b.def,
      icon: b.def.key,
      frame: 'building',
      name: b.def.name,
      f: 1,
      pick: (drop) => selectBuilding(b, drop),
    };
    buildingCells.set(b, c);
  }
  if (c.def !== b.def) {
    c.def = b.def;
    c.icon = b.def.key;
    c.name = b.def.name;
  }
  c.f = b.hp / b.mhp;
  c.badge = b.queue.length;
  return c;
}

export function BuildingsPanel({ bs }: { bs: readonly Building[] }): JSX.Element {
  if (bs.length === 1) return <BuildingPanel b={bs[0]} />;
  cellList.length = 0;
  for (const b of bs) cellList.push(buildingCell(b));
  return <GroupPanel noun="座建筑" cells={cellList} />;
}

export function SelPanel(): JSX.Element {
  tick.value;
  aliveUnits.length = 0;
  for (const s of sel.units) if (s.alive) aliveUnits.push(s);
  aliveBs.length = 0;
  for (const b of sel.bs) if (b.alive) aliveBs.push(b);
  const units = aliveUnits;
  const bs = aliveBs;
  const body = bs.length ? <BuildingsPanel bs={bs} /> : units.length ? <UnitsPanel units={units} /> : null;
  return (
    <div id="sel" class="well">
      <GroupBar />
      {body ?? selectedZombie() ?? <IdlePanel />}
    </div>
  );
}
