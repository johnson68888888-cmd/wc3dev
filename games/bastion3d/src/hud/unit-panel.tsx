// Selection panels for soldiers, groups and inspected enemies.

import type { JSX } from 'preact';
import { isCalamity, isFiend } from '../data/calamity-wild.ts';
import { foeModel } from '../data/crowd-variants.ts';
import { wildKind } from '../data/frontier.ts';
import { GUARD_KEY, type GuardId, guardOf } from '../data/hall-posts.ts';
import { hostType } from '../data/legion.ts';
import { lordId } from '../data/lords.ts';
import { RANKS } from '../data/units.ts';
import { t } from '../i18n/t.ts';
import { activeKey, sel, selGroup, selZombieRow, type ZombieRef } from '../input/selection.ts';
import { camFocus } from '../render/camera.ts';
import { soldierPower } from '../units/power.ts';
import { rankOf } from '../units/soldier-rank.ts';
import { regenBreakdown } from '../units/stat-breakdown.ts';
import { soldierRange, soldierRate } from '../units/stat-mods.ts';
import type { Soldier } from '../units/units.ts';
import { soldierSpeedMul } from '../world/slope-speed.ts';
import { zombiePower } from '../zombies/zombie-breakdown.ts';
import { Z } from '../zombies/zombies.ts';
import { focusKind, selectKind, selectUnit } from './actions.ts';
import { ControlButton } from './control-ui.tsx';
import { type Cell, CellGrid } from './group-grid.tsx';
import { HeroPanel } from './hero-panel.tsx';
import { groupKey, hotkey } from './hotkeys.ts';
import { Act, HpLine } from './parts.tsx';
import { GroupPortrait } from './portrait-image.tsx';
import { CombatCol, SelCard, type StatRow, StatTable } from './sel-card.tsx';
import { fmt, soldierCombat, zombieCombat } from './sel-stats.ts';
import { StatusRow, soldierStatus, zombieStatus } from './status-row.tsx';
import { type TipContent, tipHandlers, tipOf } from './tooltip.tsx';
import { TroopSkills, TroopStats } from './troop-stats.tsx';
import { helperOf, zombieName } from './zombie-name.ts';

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
          <TroopStats s={s} />
          {s.ttl > 0 && s.ttlMax > 0 && (
            <div class="ttl" {...tipHandlers(tipOf(t`召唤存续 ${s.ttl.toFixed(1)} / ${s.ttlMax} 秒`))}>
              <i style={{ width: `${Math.min(100, (s.ttl / s.ttlMax) * 100).toFixed(0)}%` }} />
            </div>
          )}
        </div>
      }
      slots={s.def.boost?.rules?.length ? <TroopSkills s={s} /> : undefined}
      status={<StatusRow list={soldierStatus(s)} />}
      combat={<CombatCol {...c} />}
    />
  );
}
const kindCount = new Map<string, number>();
/** Several soldiers or buildings: title and count, one tab per kind (the active one chosen), the cell grid, and the
 *  active kind's stat table. */
export function GroupPanel(p: { cells: readonly Cell[]; rows: readonly StatRow[] }): JSX.Element {
  const key = activeKey();
  kindCount.clear();
  const first: Cell[] = [];
  for (const cell of p.cells) {
    const id = cell.def.key;
    if (!kindCount.has(id)) first.push(cell);
    kindCount.set(id, (kindCount.get(id) ?? 0) + 1);
  }
  const g = selGroup();
  const lead = p.cells.find((c) => c.def.key === key);
  const kinds: JSX.Element[] = [];
  const multi = kindCount.size > 1;
  for (const { def: d } of first)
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
        <span class="hud-name">{d.name}</span> <span class="num">{kindCount.get(d.key)}</span>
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
        <CellGrid cells={p.cells} active={key} />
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
  const lead = units.find((u) => u.def.key === key) ?? units[0];
  const d = lead.def;
  let kills = 0;
  let n = 0;
  for (const u of units) {
    kills += u.kills;
    if (u.def.key === d.key) n++;
  }
  const rate = soldierRate(lead);
  const of = t`${d.name}（选中 ${n} 名）`;
  return [
    { label: t`射程`, value: fmt(soldierRange(lead)), tip: () => [t`${of}首名士兵的攻击距离，米`] },
    { label: t`攻速`, value: `${fmt(rate, 2)}s`, tip: () => [t`${of}首名士兵每 ${fmt(rate, 2)} 秒攻击一次`] },
    { label: t`移速`, value: fmt(d.spd * soldierSpeedMul(lead), 2), tip: () => [t`${of}首名士兵的平地移速，米每秒`] },
    { label: t`击杀`, value: String(kills), tip: () => [t`选中的 ${units.length} 名一共击杀的敌人`] },
  ];
}
export function UnitsPanel({ units }: { units: readonly Soldier[] }): JSX.Element {
  if (units.length === 1) return units[0].def.hero ? <HeroPanel s={units[0]} /> : <SoldierPanel s={units[0]} />;
  cellList.length = 0;
  for (const s of units) cellList.push(soldierCell(s));
  return <GroupPanel cells={cellList} rows={groupRows(units)} />;
}

function foeKind(boss: unknown, wild: unknown, guard: GuardId | undefined): string | undefined {
  if (isCalamity(guard)) return t`灾厄`;
  if (boss) return t`世界首领`;
  if (wild) return t`中立野怪`;
  return guard && !isFiend(guard) ? t`中立守军` : undefined;
}
/** A selected zombie: looked at only, it takes no orders. */
function ZombiePanel({ r }: { r: ZombieRef }): JSX.Element | null {
  const i = selZombieRow(r);
  if (i < 0) return null;
  const boss = lordId(Z.rank[i]);
  const wild = wildKind(Z.rank[i]);
  const guard = guardOf(Z.rank[i]);
  const model = wild ?? foeModel(Z.type[i], Z.rank[i], Z.vr[i]);
  const own = helperOf(i) ?? (guard && GUARD_KEY[guard]);
  return (
    <SelCard
      icon={own ?? boss ?? wild ?? `foe:${foeModel(Z.type[i], Z.rank[i], Z.vr[i])}`}
      model={hostType(Z.host[i])?.id ?? own ?? boss ?? model}
      kind={foeKind(boss, wild, guard)}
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
