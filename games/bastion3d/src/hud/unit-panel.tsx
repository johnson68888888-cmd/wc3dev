// Selection panel for soldiers (one: portrait and stats; many: a unit grid) and for a looked-at zombie.
import type { JSX } from 'preact';
import { critChance } from '../combat-stats.ts';
import type { BuildingDef } from '../data/buildings.ts';
import { CAMPS } from '../data/camps.ts';
import { ELITE } from '../data/night.ts';
import type { UnitDef } from '../data/units.ts';
import { ZRANK, ZT } from '../data/zombies.ts';
import { G } from '../game-state.ts';
import { activeKey, sel, selZombieRow, type ZombieRef } from '../selection.ts';
import type { Soldier } from '../units.ts';
import { zPow } from '../zombie-power.ts';
import { Z, ZSTATE } from '../zombies.ts';
import { selectKind, selectUnit } from './actions.ts';
import { soldierRows, zombieRows } from './describe.ts';
import { HeroPanel } from './hero-panel.tsx';
import { hotkey } from './hotkeys.ts';
import { Icon, type IconName } from './icons/icon.tsx';
import { Act, HpLine, hpColor, Portrait, StatRows } from './parts.tsx';
import { StatusRow, soldierStatus, zombieStatus } from './status-row.tsx';

function SoldierPanel({ s }: { s: Soldier }): JSX.Element {
  return (
    <Portrait icon={s.def.key}>
      <h3>{s.def.name}</h3>
      <HpLine hp={s.hp} mhp={s.def.hp} />
      <StatusRow list={soldierStatus(s)} />
      <StatRows rows={soldierRows(s.def, s.kills, s.order.kind, critChance(s.def))} />
    </Portrait>
  );
}

/** One cell of a group grid: icon and health; click keeps only it, Shift-click drops it from the selection, Ctrl-click
 *  keeps every one of its kind. */
export type Cell = {
  id: number;
  def: UnitDef | BuildingDef;
  icon: IconName;
  name: string;
  f: number;
  badge?: number;
  pick: (drop: boolean) => void;
};

function CellGrid({ cells }: { cells: readonly Cell[] }): JSX.Element {
  return (
    <div class="ugrid">
      {cells.map((c) => (
        <Act
          key={c.id}
          act="unit"
          class={c.def.key === activeKey() ? 'u on' : 'u'}
          title={`${c.name}（Shift 点击：移出选择 · Ctrl 点击：只选同类）`}
          onClick={(e) => (e.ctrlKey || e.metaKey ? selectKind(c.def) : c.pick(e.shiftKey))}
        >
          <Icon name={c.icon} />
          {c.badge ? <b class="badge num">{c.badge}</b> : null}
          <i style={{ width: `${(c.f * 100).toFixed(0)}%`, background: hpColor(c.f) }} />
        </Act>
      ))}
    </div>
  );
}

/** Several soldiers or buildings: a title, the cell grid and, when kinds mix, one button per kind. */
export function GroupPanel<D extends UnitDef | BuildingDef>(p: {
  defs: readonly D[];
  noun: string;
  cells: readonly Cell[];
}): JSX.Element {
  const count = new Map<D, number>();
  for (const d of p.defs) count.set(d, (count.get(d) ?? 0) + 1);
  const [first] = p.defs;
  const title = count.size === 1 ? `${first.name} ×${p.defs.length}` : `已选 ${p.defs.length} ${p.noun}`;
  const active = p.defs.find((d) => d.key === activeKey());
  return (
    <>
      {count.size > 1 && active && (
        <Portrait icon={active.key}>
          <h3>{active.name}</h3>
          <div class="sub">{`${hotkey('subgroup')} 切换子组`}</div>
        </Portrait>
      )}
      <div class="info wide">
        <h3>{title}</h3>
        <CellGrid cells={p.cells} />
        {count.size > 1 && (
          <div class="acts">
            {[...count].map(([d, n]) => (
              <Act
                key={d.key}
                act="kind"
                class={d.key === activeKey() ? 'on' : undefined}
                title={`只选${d.name}`}
                onClick={() => selectKind(d)}
              >
                {d.name} ×{n}
              </Act>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

const soldierCell = (s: Soldier): Cell => ({
  id: s.id,
  def: s.def,
  icon: s.def.key,
  name: s.def.name,
  f: s.hp / s.def.hp,
  pick: (drop) => selectUnit(s, drop),
});

export function UnitsPanel({ units }: { units: readonly Soldier[] }): JSX.Element {
  if (units.length === 1) return units[0].def.hero ? <HeroPanel s={units[0]} /> : <SoldierPanel s={units[0]} />;
  return <GroupPanel defs={units.map((s) => s.def)} noun="名士兵" cells={units.map(soldierCell)} />;
}

/** Name of zombie i: a champion, an elite, a camp's leader or guard, or just its type. */
function zombieName(i: number): string {
  const t = ZT[Z.type[i]].name;
  const r = Z.rank[i];
  const e = ELITE[r];
  if (e) return r === ZRANK.champion ? e.name : `${e.name}${t}`;
  const c = G.camps[Z.camp[i] - 1];
  if (!c) return t;
  return `${t}${r === ZRANK.leader ? '首领' : ''}（${CAMPS.tiers[c.tier].name}）`;
}

/** A selected zombie: looked at only, it takes no orders. */
function ZombiePanel({ r }: { r: ZombieRef }): JSX.Element | null {
  const i = selZombieRow(r);
  if (i < 0) return null;
  const t = ZT[Z.type[i]];
  return (
    <Portrait icon="zombie" foe>
      <h3 class="foe">{zombieName(i)}</h3>
      <HpLine hp={Z.hp[i]} mhp={Z.mhp[i]} />
      <StatusRow list={zombieStatus(i)} />
      <StatRows rows={zombieRows(t, Z.state[i] === ZSTATE.dormant, zPow(i))} />
    </Portrait>
  );
}

/** The selected zombie's panel, or null when none is selected (or it just died). */
export function selectedZombie(): JSX.Element | null {
  return sel.z && selZombieRow(sel.z) >= 0 ? <ZombiePanel r={sel.z} /> : null;
}
