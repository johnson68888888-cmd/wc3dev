// Selection panel (the console's middle): the shared panel of the selected building, soldier, hero or zombie, a
// group's grid, else the idle quick actions. Actions live on the command card.

import type { JSX } from 'preact';
import { bldRegenBreakdown } from '../buildings/bld-breakdown.ts';
import type { Building } from '../buildings/buildings.ts';
import { jobName, researchAt, researchProgress } from '../buildings/research-state.ts';
import { queueLeft, trainCost } from '../buildings/train.ts';
import { maxLevel } from '../buildings/upgrade.ts';
import { hostType } from '../data/legion.ts';
import { UDEF } from '../data/units.ts';
import { t } from '../i18n/t.ts';
import { activeKey, sel } from '../input/selection.ts';
import { costText } from '../sim/cost-text.ts';
import { SUPPORT_F } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import type { Soldier } from '../units/units.ts';
import { cancelTrainAt, selectBuilding } from './actions.ts';
import { buildText } from './building-hover-text.ts';
import { buildingKind } from './describe.ts';
import { GarrisonRoster } from './garrison-col.tsx';
import { GroupBar } from './group-bar.tsx';
import type { Cell } from './group-grid.tsx';
import { industryProgress } from './horde-progress.ts';
import { Icon } from './icons/icon.tsx';
import { IdleDock } from './idle-dock.tsx';
import { HpLine } from './parts.tsx';
import { CombatCol, SelCard } from './sel-card.tsx';
import { buildingCombat } from './sel-stats.ts';
import { type RichTip, tick } from './state.ts';
import { buildingStatus, StatusRow } from './status-row.tsx';
import { tipHandlers, tipOf } from './tooltip.tsx';
import { GroupPanel, selectedZombie, UnitsPanel } from './unit-panel.tsx';

/** A queued soldier's note, live: its place and when it comes out, what cancelling returns. */
function queueTip(b: Building, i: number): RichTip {
  const at = Math.min(i, b.queue.length - 1);
  const k = b.queue[at];
  if (!k) return { title: t`队列已空` };
  const d = UDEF[k];
  const rows = [
    { k: t`排队`, v: at ? t`第 ${at + 1} 个` : t`训练中` },
    { k: t`出兵`, v: t`${Math.ceil(queueLeft(b, at))} 秒后` },
  ];
  return {
    title: t`取消${d.name}`,
    rows,
    lines: [t`返还 ${costText(trainCost(d), true)}`],
    foot: t`Backspace 退最后一个`,
  };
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
          {...tipHandlers(() => ({ live: () => queueTip(b, i) }))}
          onClick={() => cancelTrainAt(b, i)}
          onContextMenu={(e) => {
            e.preventDefault();
            cancelTrainAt(b, i);
          }}
        >
          <Icon name={k} />
          {i === 0 && <i class="bar" style={{ '--f': Math.min(1, Math.max(0, f)) }} />}
        </button>
      ))}
    </div>
  );
}

/** Construction progress, or the training queue: the building's main column between its bars and status row. */
function Progress({ b }: { b: Building }): JSX.Element | null {
  if (!b.done) {
    // one number for the tip and the fill, so the bar never reads ahead of (or behind) the percentage
    const pct = Math.floor(Math.min(1, Math.max(0, b.prog)) * 100);
    return (
      <div class="prog" {...tipHandlers(tipOf(buildText(b, G.rules.buildSpeed)))}>
        <i style={{ width: `${pct}%` }} />
      </div>
    );
  }
  const work = industryProgress(b);
  if (work)
    return (
      <div class="prog" {...tipHandlers(tipOf(work.title))}>
        <i style={{ width: `${work.pct}%` }} />
      </div>
    );
  const job = researchAt(b.id);
  if (job) {
    const pct = Math.floor(researchProgress(job) * 100);
    return (
      <div class="prog" {...tipHandlers(tipOf(`${jobName(job)} · ${pct}%`))}>
        <i style={{ width: `${pct}%` }} />
      </div>
    );
  }
  return <Queue b={b} />;
}

function buildingIcon(b: Building) {
  if (b.st.model === 'house2' || b.st.model === 'catapult2') return b.st.model;
  return b.def.key === 'cc' && b.lv > 1 ? (b.lv === 2 ? 'cc2' : 'cc3') : b.def.key;
}
function BuildingPanel({ b }: { b: Building }): JSX.Element {
  const work = industryProgress(b);
  const top = maxLevel(b.def.key);
  return (
    <SelCard
      managed={b.ai ? 'building' : undefined}
      icon={buildingIcon(b)}
      model={hostType(b.host ?? 0)?.site}
      level={top > 1 ? b.lv : undefined}
      name={b.f === SUPPORT_F ? t`盟军 · ${b.st.name}` : b.st.name}
      kind={work ? `${work.title} ${work.pct}%` : b.host ? b.def.note : buildingKind(b.def)}
      main={
        <>
          <div class="bars">
            <HpLine hp={b.hp} mhp={b.mhp} regen={bldRegenBreakdown(b)} />
          </div>
          <Progress b={b} />
        </>
      }
      status={<StatusRow list={buildingStatus(b)} />}
      combat={<CombatCol {...buildingCombat(b)} />}
      slots={b.def.garrison ? <GarrisonRoster b={b} /> : undefined}
    />
  );
}

function IdlePanel(): JSX.Element {
  return <IdleDock />;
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
      icon: buildingIcon(b),
      name: b.st.name,
      f: 1,
      pick: (drop) => selectBuilding(b, drop),
    };
    buildingCells.set(b, c);
  }
  if (c.def !== b.def || c.icon !== buildingIcon(b)) {
    c.def = b.def;
    c.icon = buildingIcon(b);
    c.name = b.st.name;
  }
  c.f = b.hp / b.mhp;
  c.managed = b.ai ? 'building' : undefined;
  c.badge = b.queue.length;
  return c;
}

export function BuildingsPanel({ bs }: { bs: readonly Building[] }): JSX.Element {
  if (bs.length === 1) return <BuildingPanel b={bs[0]} />;
  cellList.length = 0;
  for (const b of bs) cellList.push(buildingCell(b));
  const key = activeKey();
  const first = bs.find((b) => b.def.key === key) ?? bs[0];
  return <GroupPanel cells={cellList} rows={buildingCombat(first).rows} />;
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
