// Combat columns of the selection panel (sel-card.tsx): 攻击 / 护甲 and the stat table of a soldier or hero, a
// zombie and a building, read from their live stats. Damage and armour types live only in the two rows' hover notes.
import type { OrderKind } from '@wc3dev/rts/sim';
import type { Building } from '../buildings/buildings.ts';
import { ARMOR_NAME, type ArmorType, ATK_NAME, type AtkType, BUILDING_ARMOR } from '../data/damage.ts';
import { ECO_TICK } from '../data/game.ts';
import { GARRISON, type UnitDef } from '../data/units.ts';
import type { ZombieType } from '../data/zombies.ts';
import { armorTake } from '../units/units.ts';
import { atkMatrixLines, buildingInfo, ORDER_NAME } from './describe.ts';
import { pctOf } from './format.ts';
import type { BigStat, StatRow } from './sel-card.tsx';

/** A combat column's content: either big row may be missing (a building without a weapon). */
export interface Combat {
  atk?: BigStat;
  arm?: BigStat;
  rows: StatRow[];
}

/** A number as the panel writes it: at most `dp` decimals, no trailing zeros. */
export const fmt = (v: number, dp = 1): string => String(+v.toFixed(dp));
/** A green delta ('+3') when `v` is above zero, else nothing. */
const plus = (v: number, dp = 1): string | undefined => (v > 0.0001 ? `+${fmt(v, dp)}` : undefined);

function atkStat(dmg: number, atk: AtkType, bonus = 0, extra: readonly string[] = []): BigStat {
  return {
    icon: `atk:${atk}`,
    label: '攻击',
    value: fmt(dmg - bonus, 0),
    delta: plus(bonus, 0),
    tip: `攻击 · ${ATK_NAME[atk]}`,
    lines: () => [...atkMatrixLines(atk), ...extra],
  };
}

function armStat(armor: number, type: ArmorType, bonus = 0): BigStat {
  const cut = pctOf(1 - armorTake({ armor }));
  return {
    icon: `arm:${type}`,
    label: '护甲',
    value: fmt(armor - bonus),
    delta: plus(bonus),
    tip: `护甲 · ${ARMOR_NAME[type]}`,
    lines: () => [armor ? `普通与溅射伤害减免 ${cut}` : '没有数值护甲'],
  };
}

/** A soldier's or the hero's columns (`crit` odds and `critMul` as combat-stats.ts rolls them); `base` is the same
 *  unit without gear, talents and upgrades (the white part of each number; the rest shows green). */
export function soldierCombat(
  d: UnitDef,
  base: UnitDef,
  kills: number,
  order: OrderKind,
  crit: number,
  critMul: number,
): Combat {
  const rows: StatRow[] = [
    { label: '射程', value: fmt(base.range), delta: plus(d.range - base.range) },
    { label: '攻速', value: `${fmt(d.rate, 2)}s`, tip: () => [`每 ${fmt(d.rate, 2)} 秒攻击一次`] },
    { label: '移速', value: fmt(d.spd, 2) },
    { label: '视野', value: fmt(d.sight), tip: () => ['夜里缩小'] },
  ];
  if (crit > 0) rows.push({ label: '暴击', value: pctOf(crit), tip: () => [`暴击造成 ${fmt(critMul, 2)} 倍伤害`] });
  if (d.evade) rows.push({ label: '闪避', value: pctOf(d.evade) });
  rows.push({ label: '击杀', value: String(kills) }, { label: '状态', value: ORDER_NAME[order] });
  return {
    atk: atkStat(d.dmg, d.atkType, d.dmg - base.dmg),
    arm: armStat(d.armor ?? 0, d.armorType, (d.armor ?? 0) - (base.armor ?? 0)),
    rows,
  };
}

/** A zombie's columns: its hits scaled by its power `pow`. */
export function zombieCombat(t: ZombieType, asleep: boolean, pow: number): Combat {
  const dmg = Math.round(t.dmg * pow);
  const extra = t.dmg !== t.bdmg ? [`对建筑攻击 ${Math.round(t.bdmg * pow)}`] : [];
  const rows: StatRow[] = [
    { label: '攻速', value: `${t.atk}s` },
    { label: '移速', value: fmt(t.spd, 2) },
  ];
  if (t.evade) rows.push({ label: '闪避', value: pctOf(t.evade) });
  rows.push({
    label: '状态',
    value: asleep ? '沉睡' : '进攻',
    tip: () => [asleep ? '听到枪声、火声或有人靠近会惊醒' : '正在进攻'],
  });
  return { atk: atkStat(dmg, t.atkType, 0, extra), arm: armStat(t.armor ?? 0, t.armorType), rows };
}

/** Income, population and the special rule of a building, as table rows. */
function buildingRows(b: Building): StatRow[] {
  const d = b.def;
  const out: StatRow[] = [];
  const ig = b.st.ig ?? d.ig ?? 0;
  const iw = b.st.iw ?? d.iw ?? 0;
  const pop = b.st.pop ?? d.pop ?? 0;
  if (ig) out.push({ label: '金币', value: `+${ig}`, tip: () => [`每 ${ECO_TICK} 秒`] });
  if (iw || d.key === 'saw') out.push({ label: '木材', value: `+${d.key === 'saw' ? b.woodRate : iw}` });
  if (d.key === 'saw') out.push({ label: '林木', value: String(b.trees.length) });
  if (pop) out.push({ label: '人口', value: `+${pop}` });
  if (d.sight) out.push({ label: '视野', value: fmt(d.sight) });
  return out;
}

/** A building's columns: its weapon with the garrison's bonus in green, its fortified armour, then its rows. */
export function buildingCombat(b: Building): Combat {
  const d = b.def;
  const range = b.st.range ?? 0;
  const garDmg = b.garN * GARRISON.dmg;
  const garRng = b.garN * GARRISON.range;
  const garArm = Math.round(b.garN * GARRISON.armor * 100);
  const rows: StatRow[] = [];
  let atk: BigStat | undefined;
  if (range > 0) {
    const extra = [
      ...(b.st.splash ? [`溅射半径 ${b.st.splash} 米`] : []),
      ...(b.st.minRange ? [`近处盲区 ${b.st.minRange} 米`] : []),
    ];
    atk = atkStat((b.st.dmg ?? 0) + garDmg, b.st.atkType ?? d.atkType ?? 'normal', garDmg, extra);
    rows.push(
      { label: '射程', value: fmt(range), delta: plus(garRng) },
      { label: '攻速', value: `${fmt(b.st.rate ?? 0, 2)}s` },
    );
    if (b.st.splash) rows.push({ label: '溅射', value: fmt(b.st.splash) });
  }
  const arm: BigStat = {
    icon: `arm:${BUILDING_ARMOR}`,
    label: '护甲',
    value: ARMOR_NAME[BUILDING_ARMOR],
    delta: garArm ? `-${garArm}%` : undefined,
    tip: `护甲 · ${ARMOR_NAME[BUILDING_ARMOR]}`,
    lines: () => [buildingInfo(d), ...(garArm ? [`驻军让受到的伤害减少 ${garArm}%`] : [])],
  };
  return { atk, arm, rows: [...rows, ...buildingRows(b)] };
}

/** The garrison tip: range and damage only for a building with its own weapon (b.st.range), the cut taken always. */
export function garrisonLines(b: Building): string[] {
  const n = Math.max(1, b.garN);
  const cut = `受到伤害 -${Math.round(n * GARRISON.armor * 100)}%`;
  const each = b.st.range ? `射程 +${n * GARRISON.range}、攻击 +${n * GARRISON.dmg}、${cut}` : cut;
  return [
    b.garN ? `当前加成：${each}` : `每名驻军：${each}`,
    `驻军用自己的武器射击，射程 +${GARRISON.shotRange}`,
    '着火时自动撤出',
  ];
}
