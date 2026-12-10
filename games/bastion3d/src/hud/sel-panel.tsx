// Selection panel (the console's middle): portrait and WC3-style iconic stats of the selected buildings, soldiers or
// zombie, else the game title and compact shortcut key-caps. Actions live on the command card.
import { keyLabel } from '@wc3dev/input';
import type { JSX } from 'preact';
import type { Building } from '../buildings.ts';
import { input } from '../camera.ts';
import { costText } from '../cost-text.ts';
import { UDEF } from '../data/units.ts';
import { BINDINGS } from '../keymap.ts';
import { sel } from '../selection.ts';
import { trainCost } from '../train.ts';
import type { Soldier } from '../units.ts';
import { maxLevel } from '../upgrade.ts';
import { cancelTrainAt, selectBuilding } from './actions.ts';
import { BuildingStats, GarrisonRoster } from './building-stats.tsx';
import { GroupBar } from './group-bar.tsx';
import { buildHelp, hotkey } from './hotkeys.ts';
import { Icon } from './icons/icon.tsx';
import { IdleDock } from './idle-dock.tsx';
import { HpLine, Portrait } from './parts.tsx';
import { tick } from './state.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';
import { type Cell, GroupPanel, selectedZombie, UnitsPanel } from './unit-panel.tsx';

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
      <BuildingStats b={b} />
      <GarrisonRoster b={b} />
      <Queue b={b} />
    </Portrait>
  );
}

/** Compact shortcut badges for the idle panel: short key-cap + label, hover reveals the full tip. */
function idleKeyChips(): readonly [string, string, string][] {
  const rot = `${hotkey('camRotLeft')}/${hotkey('camRotRight')}`;
  const foc = hotkey('focusSelection');
  const marks = `${keyLabel(BINDINGS, 'camRecall', 0)}–${keyLabel(BINDINGS, 'camRecall', 3)}`;
  return [
    ['↑←↓→', '平移', '方向键或鼠标移至屏幕边缘平移镜头'],
    [rot, '旋转', '按键或按住鼠标中键拖动旋转视角'],
    ['滚轮', '缩放', '滚动鼠标滚轮缩放镜头远近'],
    [hotkey('home'), '警报 / 基地', '跳到最近受攻击警报；无警报时回到指挥中心'],
    [foc, '聚焦选中', `镜头对准选中的单位；Shift+${foc} 或连按两下持续跟随`],
    [marks, '镜头书签', `Shift+${marks} 存储视角，按对应键快速跳回`],
    [hotkey('buildMenu'), '建造', `未选中时直接按 1–0、[、]、\\、; 快速建造；任意状态按 ${buildHelp()}`],
  ];
}

function IdlePanel(): JSX.Element {
  const how = input.pointer.touch
    ? '点选单位或建筑 · 单指拖动平移 · 双指缩放旋转 · 长按下令'
    : '左键选控 · 框选编队 · 右键移动或攻击';
  return (
    <>
      <Portrait icon="crest">
        <h3 class="title">尸潮孤城</h3>
        <div class="sub">{how}</div>
        {!input.pointer.touch && (
          <div class="key-chips">
            {idleKeyChips().map(([k, name, detail]) => (
              <span key={name} class="key-chip" {...tipHandlers(tipOf(name, k, () => [detail]))}>
                <kbd>{k}</kbd>
                <span>{name}</span>
              </span>
            ))}
          </div>
        )}
      </Portrait>
      <IdleDock />
    </>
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
  const frost = !bs.length && units.length > 0 && units.every((u) => u.def.key === 'lichking' || u.def.key === 'ghoul');
  return (
    <div id="sel" class="well" data-theme={frost ? 'frost' : undefined}>
      <GroupBar />
      {body ?? selectedZombie() ?? <IdlePanel />}
    </div>
  );
}
