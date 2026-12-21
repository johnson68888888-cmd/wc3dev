// Selection panel for soldiers (one: the shared panel; many: kind tabs, a unit grid and a stat table) and for a
// looked-at zombie.
import { Component, type JSX } from 'preact';
import { BLOAT } from '../data/bloat.ts';
import { BREAKER } from '../data/breaker.ts';
import type { BuildingDef } from '../data/buildings.ts';
import { CALDERA, MOUNTAIN_LORD } from '../data/caldera.ts';
import { CAMPS } from '../data/camps.ts';
import { foeModel } from '../data/crowd-variants.ts';
import { FATHER } from '../data/father.ts';
import { fieldModel, wildKind } from '../data/frontier.ts';
import { ELITE } from '../data/night.ts';
import { RAM } from '../data/ram.ts';
import { WITCH } from '../data/siege.ts';
import { RANKS, type UnitDef } from '../data/units.ts';
import { SPITTER, ZRANK, ZT } from '../data/zombies.ts';
import { t } from '../i18n/t.ts';
import { activeKey, sel, selGroup, selZombieRow, type ZombieRef } from '../input/selection.ts';
import { camFocus } from '../render/camera.ts';
import { G } from '../sim/game-state.ts';
import { soldierPower } from '../units/power.ts';
import { rankOf } from '../units/soldier-rank.ts';
import { regenBreakdown } from '../units/stat-breakdown.ts';
import type { Soldier } from '../units/units.ts';
import { zombiePower } from '../zombies/zombie-breakdown.ts';
import { Z } from '../zombies/zombies.ts';
import { focusKind, selectKind, selectUnit } from './actions.ts';
import { ControlBadge, ControlButton } from './control-ui.tsx';
import { HeroPanel } from './hero-panel.tsx';
import { groupKey, hotkey } from './hotkeys.ts';
import { Icon, type IconName } from './icons/icon.tsx';
import { Act, HpLine, hpTone } from './parts.tsx';
import { GroupPortrait } from './portrait-image.tsx';
import { CombatCol, SelCard, type StatRow, StatTable } from './sel-card.tsx';
import { fmt, soldierCombat, zombieCombat } from './sel-stats.ts';
import { StatusRow, soldierStatus, zombieStatus } from './status-row.tsx';
import { type TipContent, tipHandlers, tipOf } from './tooltip.tsx';

/** The rank's name of a soldier with `kills` kills (data/units.ts RANKS), '' below the first rank. */
function rankName(kills: number): string {
  const r = rankOf(kills);
  return r ? RANKS[r - 1].name : '';
}
function SoldierPanel({ s }: { s: Soldier }): JSX.Element {
  const c = soldierCombat(s, s.order.kind);
  return (
    <SelCard
      managed={s.ai ? 'soldier' : undefined}
      icon={s.def.key}
      name={s.def.name}
      kind={rankName(s.kills) || undefined}
      power={soldierPower(s)}
      onPortrait={() => camFocus(s.x, s.z)}
      main={
        <div class="bars">
          <HpLine hp={s.hp} mhp={s.def.hp} regen={regenBreakdown(s)} />
          {s.ttl > 0 && s.ttlMax > 0 && (
            <div class="ttl" {...tipHandlers(tipOf(t`召唤存续 ${s.ttl.toFixed(1)} / ${s.ttlMax} 秒`))}>
              <i style={{ width: `${Math.min(100, (s.ttl / s.ttlMax) * 100).toFixed(0)}%` }} />
            </div>
          )}
        </div>
      }
      status={<StatusRow list={soldierStatus(s)} />}
      combat={<CombatCol {...c} />}
    />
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
  managed?: 'hero' | 'building' | 'soldier';
  /** rank stars of a soldier */
  stars?: number;
  pick: (drop: boolean) => void;
};
/** Health bar steps: cells whose bar moves less than one step skip re-rendering. */
const F_STEPS = 50;
const quantF = (f: number): number => Math.round(Math.min(1, Math.max(0, f)) * F_STEPS);
type CellProps = {
  c: Cell;
  managed: Cell['managed'];
  icon: IconName;
  q: number;
  on: boolean;
  badge: number;
  stars: number;
};
/** One grid button; re-renders only when its icon, health step, badge or active-kind highlight changes. */
class CellButton extends Component<CellProps> {
  override shouldComponentUpdate(n: CellProps): boolean {
    const p = this.props;
    return (
      n.c !== p.c ||
      n.managed !== p.managed ||
      n.icon !== p.icon ||
      n.q !== p.q ||
      n.on !== p.on ||
      n.badge !== p.badge ||
      n.stars !== p.stars
    );
  }
  private readonly click = (e: MouseEvent): void => {
    const { c } = this.props;
    if (e.ctrlKey || e.metaKey) selectKind(c.def);
    else c.pick(e.shiftKey);
  };
  render({ c, q, on, badge, stars }: CellProps): JSX.Element {
    return (
      <Act
        act="unit"
        class={on ? 'u on' : 'u'}
        {...tipHandlers(tipOf(c.name, undefined, () => [t`Shift 点击：移出选择 · Ctrl 点击：只选同类`]))}
        data-kind={c.def.key}
        onClick={this.click}
      >
        <Icon name={c.icon} />
        {c.managed && <ControlBadge kind={c.managed} />}
        {badge ? <b class="badge num">{badge}</b> : null}
        {stars ? <b class="stars">{'★'.repeat(stars)}</b> : null}
        <i class={`hpb ${hpTone(q / F_STEPS)}`} style={{ '--f': q / F_STEPS }} />
      </Act>
    );
  }
}
function CellGrid({ cells }: { cells: readonly Cell[] }): JSX.Element {
  const key = activeKey();
  return (
    <div class="ugrid">
      {cells.map((c) => (
        <CellButton
          key={c.id}
          c={c}
          managed={c.managed}
          icon={c.icon}
          q={quantF(c.f)}
          on={c.def.key === key}
          badge={c.badge ?? 0}
          stars={c.stars ?? 0}
        />
      ))}
    </div>
  );
}
const kindCount = new Map<UnitDef | BuildingDef, number>();
/** Several soldiers or buildings: title and count, one tab per kind (the active one chosen), the cell grid, and the
 *  active kind's stat table. */
export function GroupPanel(p: { cells: readonly Cell[]; rows: readonly StatRow[] }): JSX.Element {
  const key = activeKey();
  kindCount.clear();
  for (const { def } of p.cells) kindCount.set(def, (kindCount.get(def) ?? 0) + 1);
  const g = selGroup();
  const lead = p.cells.find((c) => c.def.key === key);
  const kinds: JSX.Element[] = [];
  const multi = kindCount.size > 1;
  for (const [d, k] of kindCount)
    kinds.push(
      <Act
        key={d.key}
        act="kind"
        class={d.key === key && multi ? 'tab chosen' : 'tab'}
        {...tipHandlers(
          tipOf(d.name, undefined, multi ? () => [t`点击：切换子组（保留全部）`, t`Ctrl 点击：只保留此类`] : undefined),
        )}
        onClick={(e) => {
          if (e.ctrlKey || e.metaKey) selectKind(d);
          else focusKind(d);
        }}
      >
        <span class="hud-name">{d.name}</span> <span class="num">{k}</span>
      </Act>,
    );
  return (
    <div class="grp">
      <div class="grp-main">
        <header>
          {g >= 0 && <h3>{t`编队 ${groupKey(g)}`}</h3>}
          <ControlButton />
          {kinds}
        </header>
        <CellGrid cells={p.cells} />
      </div>
      <div class="col-rule" />
      <div class="stats">
        {lead && <GroupPortrait icon={lead.icon} tip={groupTip(lead.name, p.cells)} />}
        <StatTable rows={p.rows} />
      </div>
    </div>
  );
}
/** The group portrait's note: the highlighted kind, how many of it are selected, how to switch kinds. */
const groupTip = (name: string, cells: readonly Cell[]): (() => TipContent) =>
  tipOf(name, undefined, () => [
    t`选中 ${cells.filter((c) => c.name === name).length} 名，共 ${cells.length} 个单位`,
    t`${hotkey('subgroup')} 切换高亮的一类，指令卡和技能键跟着它`,
  ]);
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
  c.managed = s.ai ? (s.def.hero ? 'hero' : 'soldier') : undefined;
  c.stars = rankOf(s.kills);
  return c;
}
/** The active kind's (else the first soldier's) range, rate and speed, and the group's kills. */
function groupRows(units: readonly Soldier[]): StatRow[] {
  const key = activeKey();
  const d = (units.find((u) => u.def.key === key) ?? units[0]).def;
  let kills = 0;
  for (const u of units) kills += u.kills;
  const n = units.filter((u) => u.def.key === d.key).length;
  const of = t`${d.name}（选中 ${n} 名）`;
  return [
    { label: t`射程`, value: fmt(d.range), tip: () => [t`${of}攻击的最远距离，米`] },
    { label: t`攻速`, value: `${fmt(d.rate, 2)}s`, tip: () => [t`${of}每 ${fmt(d.rate, 2)} 秒攻击一次`] },
    { label: t`移速`, value: fmt(d.spd, 2), tip: () => [t`${of}每秒走这么多米，上坡更慢`] },
    { label: t`击杀`, value: String(kills), tip: () => [t`选中的 ${units.length} 名一共击杀的敌人`] },
  ];
}
export function UnitsPanel({ units }: { units: readonly Soldier[] }): JSX.Element {
  if (units.length === 1) return units[0].def.hero ? <HeroPanel s={units[0]} /> : <SoldierPanel s={units[0]} />;
  cellList.length = 0;
  for (const s of units) cellList.push(soldierCell(s));
  return <GroupPanel cells={cellList} rows={groupRows(units)} />;
}
/** Name of zombie i: a champion, an elite, a camp's leader or guard, or just its type. */
function zombieName(i: number): string {
  const wild = wildKind(Z.rank[i]);
  if (wild) return fieldModel(wild).name;
  const base = ZT[Z.type[i]].name;
  const r = Z.rank[i];
  if (r === ZRANK.caldera) return MOUNTAIN_LORD.name;
  const e = ELITE[r];
  if (e) return r === ZRANK.champion ? e.name : `${e.name}${base}`;
  if (r === ZRANK.father) return FATHER.name;
  if (r === ZRANK.witch) return WITCH.name;
  if (r === ZRANK.spitter) return SPITTER.name;
  if (r === ZRANK.breaker) return BREAKER.name;
  if (r === ZRANK.bloat) return BLOAT.name;
  if (r === ZRANK.ram) return RAM.name;
  const c = G.camps[Z.camp[i] - 1];
  if (!c) return base;
  return `${base}${r === ZRANK.leader ? t`首领` : ''}（${CAMPS.tiers[c.tier].name}）`;
}
/** A selected zombie: looked at only, it takes no orders. */
function ZombiePanel({ r }: { r: ZombieRef }): JSX.Element | null {
  const i = selZombieRow(r);
  if (i < 0) return null;
  const boss = Z.rank[i] === ZRANK.caldera;
  const wild = wildKind(Z.rank[i]);
  const model = wild ?? foeModel(Z.type[i], Z.rank[i], Z.vr[i]);
  return (
    <SelCard
      icon={boss ? CALDERA : (wild ?? `foe:${foeModel(Z.type[i], Z.rank[i], Z.vr[i])}`)}
      model={boss ? CALDERA : model}
      kind={boss ? t`世界首领` : wild ? t`中立野怪` : undefined}
      foe
      name={zombieName(i)}
      main={
        <div class="bars">
          <HpLine hp={Z.hp[i]} mhp={Z.mhp[i]} />
        </div>
      }
      power={zombiePower(i)}
      status={<StatusRow list={zombieStatus(i)} />}
      combat={<CombatCol {...zombieCombat(i)} />}
    />
  );
}
/** The selected zombie's panel, or null when none is selected (or it just died). */
export function selectedZombie(): JSX.Element | null {
  return sel.z && selZombieRow(sel.z) >= 0 ? <ZombiePanel r={sel.z} /> : null;
}
