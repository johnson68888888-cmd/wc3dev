// Selection panel for soldiers (one: portrait and stats; many: a unit grid) and for a looked-at zombie.
import { Component, type JSX } from 'preact';
import { critChance } from '../combat-stats.ts';
import type { BuildingDef } from '../data/buildings.ts';
import { CAMPS } from '../data/camps.ts';
import { ELITE } from '../data/night.ts';
import { RANKS, type UnitDef } from '../data/units.ts';
import { ZRANK, ZT, ZTYPE } from '../data/zombies.ts';
import { G } from '../game-state.ts';
import { activeKey, sel, selZombieRow, type ZombieRef } from '../selection.ts';
import { rankOf } from '../soldier-rank.ts';
import type { Soldier } from '../units.ts';
import { zPow } from '../zombie-power.ts';
import { Z, ZSTATE } from '../zombies.ts';
import { selectKind, selectUnit } from './actions.ts';
import { HeroPanel } from './hero-panel.tsx';
import { hotkey } from './hotkeys.ts';
import { Icon, type IconName } from './icons/icon.tsx';
import { Act, HpLine, hpColor, Portrait } from './parts.tsx';
import { SoldierStats, ZombieStats } from './stat-chips.tsx';
import { StatusRow, soldierStatus, zombieStatus } from './status-row.tsx';
import { tipHandlers, tipOf } from './tooltip.tsx';

/** Rank chevrons and name of a soldier with `kills` kills (data/units.ts RANKS); nothing below the first rank. */
function Rank({ kills }: { kills: number }): JSX.Element | null {
  const r = rankOf(kills);
  return r ? (
    <small class="lv">
      {'▲'.repeat(r)} {RANKS[r - 1].name}
    </small>
  ) : null;
}

function SoldierPanel({ s }: { s: Soldier }): JSX.Element {
  return (
    <Portrait icon={s.def.key} frame={s.def.key === 'ghoul' ? undefined : 'unit'}>
      <h3>
        {s.def.name}
        <Rank kills={s.kills} />
        {s.ttl > 0 && <small class="lv">剩余 {Math.ceil(s.ttl)} 秒</small>}
      </h3>
      <HpLine hp={s.hp} mhp={s.def.hp} regen={s.def.regen} />
      {s.ttl > 0 && s.ttlMax > 0 && (
        <div class="ttl" {...tipHandlers(tipOf(`召唤存续 ${s.ttl.toFixed(1)} / ${s.ttlMax} 秒`))}>
          <i style={{ width: `${Math.min(100, (s.ttl / s.ttlMax) * 100).toFixed(0)}%` }} />
        </div>
      )}
      <StatusRow list={soldierStatus(s)} />
      <SoldierStats d={s.def} kills={s.kills} order={s.order.kind} crit={critChance(s.def)} />
    </Portrait>
  );
}

/** One cell of a group grid: icon and health; click keeps only it, Shift-click drops it from the selection, Ctrl-click
 *  keeps every one of its kind. */
export type Cell = {
  id: number;
  def: UnitDef | BuildingDef;
  icon: IconName;
  /** icon frame kind: a soldier's or a building's colour */
  frame: 'unit' | 'building';
  name: string;
  f: number;
  badge?: number;
  pick: (drop: boolean) => void;
};

/** Health bar steps: cells whose bar moves less than one step skip re-rendering. */
const F_STEPS = 50;
const quantF = (f: number): number => Math.round(Math.min(1, Math.max(0, f)) * F_STEPS);

type CellProps = { c: Cell; icon: IconName; q: number; on: boolean; badge: number };

/** One grid button; re-renders only when its icon, health step, badge or active-kind highlight changes. */
class CellButton extends Component<CellProps> {
  override shouldComponentUpdate(n: CellProps): boolean {
    const p = this.props;
    return n.c !== p.c || n.icon !== p.icon || n.q !== p.q || n.on !== p.on || n.badge !== p.badge;
  }

  private readonly click = (e: MouseEvent): void => {
    const { c } = this.props;
    if (e.ctrlKey || e.metaKey) selectKind(c.def);
    else c.pick(e.shiftKey);
  };

  render({ c, q, on, badge }: CellProps): JSX.Element {
    return (
      <Act
        act="unit"
        class={on ? 'u on' : 'u'}
        {...tipHandlers(tipOf(c.name, undefined, () => ['Shift 点击：移出选择 · Ctrl 点击：只选同类']))}
        onClick={this.click}
      >
        <Icon name={c.icon} frame={c.frame} />
        {badge ? <b class="badge num">{badge}</b> : null}
        <i style={{ width: `${q * (100 / F_STEPS)}%`, background: hpColor(q / F_STEPS) }} />
      </Act>
    );
  }
}

function CellGrid({ cells }: { cells: readonly Cell[] }): JSX.Element {
  const key = activeKey();
  return (
    <div class="ugrid">
      {cells.map((c) => (
        <CellButton key={c.id} c={c} icon={c.icon} q={quantF(c.f)} on={c.def.key === key} badge={c.badge ?? 0} />
      ))}
    </div>
  );
}

const kindCount = new Map<UnitDef | BuildingDef, number>();

/** Several soldiers or buildings: a title, the cell grid and, when kinds mix, one button per kind. */
export function GroupPanel(p: { noun: string; cells: readonly Cell[] }): JSX.Element {
  const key = activeKey();
  kindCount.clear();
  let active: UnitDef | BuildingDef | undefined;
  let activeFrame: Cell['frame'] = 'unit';
  for (const { def, frame } of p.cells) {
    kindCount.set(def, (kindCount.get(def) ?? 0) + 1);
    if (def.key === key) {
      active = def;
      activeFrame = frame;
    }
  }
  const n = p.cells.length;
  const mixed = kindCount.size > 1;
  const title = mixed ? `已选 ${n} ${p.noun}` : `${p.cells[0].def.name} ×${n}`;
  const kinds: JSX.Element[] = [];
  if (mixed) {
    for (const [d, k] of kindCount) {
      kinds.push(
        <Act
          key={d.key}
          act="kind"
          class={d.key === key ? 'on' : undefined}
          {...tipHandlers(tipOf(`只选${d.name}`))}
          onClick={() => selectKind(d)}
        >
          {d.name} ×{k}
        </Act>,
      );
    }
  }
  return (
    <>
      {mixed && active && (
        <Portrait icon={active.key} frame={activeFrame}>
          <h3>{active.name}</h3>
          <div class="sub">{`${hotkey('subgroup')} 切换子组`}</div>
        </Portrait>
      )}
      <div class="info wide">
        <h3>{title}</h3>
        <CellGrid cells={p.cells} />
        {mixed && <div class="acts">{kinds}</div>}
      </div>
    </>
  );
}

const soldierCells = new WeakMap<Soldier, Cell>();
const cellList: Cell[] = [];

/** The soldier's grid cell: built once per soldier (so `pick` is one closure), its health and def are refreshed. */
function soldierCell(s: Soldier): Cell {
  let c = soldierCells.get(s);
  if (!c) {
    c = {
      id: s.id,
      def: s.def,
      icon: s.def.key,
      frame: 'unit',
      name: s.def.name,
      f: 1,
      pick: (drop) => selectUnit(s, drop),
    };
    soldierCells.set(s, c);
  }
  if (c.def !== s.def) {
    c.def = s.def;
    c.icon = s.def.key;
    c.name = s.def.name;
  }
  c.f = s.hp / s.def.hp;
  return c;
}

export function UnitsPanel({ units }: { units: readonly Soldier[] }): JSX.Element {
  if (units.length === 1) return units[0].def.hero ? <HeroPanel s={units[0]} /> : <SoldierPanel s={units[0]} />;
  cellList.length = 0;
  for (const s of units) cellList.push(soldierCell(s));
  return <GroupPanel noun="名士兵" cells={cellList} />;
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

/** Distinct monster portrait icon by zombie type and rank. */
function zombiePortrait(type: number, rank: number): IconName {
  if (type === ZTYPE.boss) return 'foe:boss';
  if (rank === ZRANK.champion) return 'foe:champion';
  if (rank === ZRANK.elite) return 'foe:elite';
  if (rank === ZRANK.bloat) return 'foe:bloat';
  if (rank === ZRANK.ram) return 'foe:ram';
  if (rank === ZRANK.leader) return 'foe:leader';
  if (type === ZTYPE.runner) return 'foe:runner';
  if (type === ZTYPE.fat) return 'foe:fat';
  return 'foe:walker';
}

/** A selected zombie: looked at only, it takes no orders. */
function ZombiePanel({ r }: { r: ZombieRef }): JSX.Element | null {
  const i = selZombieRow(r);
  if (i < 0) return null;
  const t = ZT[Z.type[i]];
  return (
    <Portrait icon={zombiePortrait(Z.type[i], Z.rank[i])} frame="enemy" foe>
      <h3 class="foe">{zombieName(i)}</h3>
      <HpLine hp={Z.hp[i]} mhp={Z.mhp[i]} />
      <StatusRow list={zombieStatus(i)} />
      <ZombieStats t={t} asleep={Z.state[i] === ZSTATE.dormant} pow={zPow(i)} />
    </Portrait>
  );
}

/** The selected zombie's panel, or null when none is selected (or it just died). */
export function selectedZombie(): JSX.Element | null {
  return sel.z && selZombieRow(sel.z) >= 0 ? <ZombiePanel r={sel.z} /> : null;
}
