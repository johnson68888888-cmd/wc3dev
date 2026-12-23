// Combat columns of the selection panel (sel-card.tsx): 攻击 / 护甲 and the stat table of a soldier or hero, a
// zombie and a building. Every number comes from a stat breakdown (the sim's own modifier functions), so the white
// value, the green or red change and the hover's source rows never need a second formula here.
import type { OrderKind } from '@wc3dev/rts/sim';
import {
  bldArrowsBreakdown,
  bldAtkBreakdown,
  bldRangeBreakdown,
  bldRateBreakdown,
  bldSplashBreakdown,
  bldTakeBreakdown,
} from '../buildings/bld-breakdown.ts';
import type { Building } from '../buildings/buildings.ts';
import { WAVE } from '../data/awakening.ts';
import { BLD_RULES } from '../data/building-rules.ts';
import { ARMOR_NAME, type ArmorType, ATK_NAME, type AtkType, BUILDING_ARMOR } from '../data/damage.ts';
import { verseAt } from '../data/father.ts';
import { ECO_TICK } from '../data/game.ts';
import { guardOf } from '../data/hall-posts.ts';
import { hostDamage, hostType } from '../data/legion.ts';
import { statsOf } from '../data/lords.ts';
import { WITCH } from '../data/siege.ts';
import { GARRISON, RANKS } from '../data/units.ts';
import { SPITTER, siegeRange, type ZombieType, ZRANK, ZT } from '../data/zombies.ts';
import { hasPowerSplash } from '../gear/upgrade.ts';
import { t, tr } from '../i18n/t.ts';
import { G } from '../sim/game-state.ts';
import { fighterOf } from '../sky/hired.ts';
import { machineIn } from '../sky/host.ts';
import { memberOf } from '../tide/court.ts';
import { wildOf } from '../tide/wild.ts';
import { critMulOf } from '../units/combat-stats.ts';
import { rankOf } from '../units/soldier-rank.ts';
import {
  ampBreakdown,
  armorBreakdown,
  atkBreakdown,
  critBreakdown,
  onHitBreakdown,
  rangeBreakdown,
  rateBreakdown,
  type StatBreakdown,
  sightBreakdown,
  spdBreakdown,
} from '../units/stat-breakdown.ts';
import { armorCut, type Soldier } from '../units/units.ts';
import { zAtkBreakdown, zSpdBreakdown } from '../zombies/zombie-breakdown.ts';
import { zBldPow } from '../zombies/zombie-power.ts';
import { Z, ZSTATE } from '../zombies/zombies.ts';
import { atkMatrixLines, buildingInfo, ORDER_NAME } from './describe.ts';
import { pctOf } from './format.ts';
import { guardMove } from './guard-move.ts';
import { lordMove } from './lord-move.ts';
import type { BigStat, StatRow } from './sel-card.tsx';
import { evadeNote, ORDER_NOTE, RANGE_NOTE, SIGHT_NOTE } from './stat-notes.ts';
import { type StatFmt, shownStat } from './stat-tip.ts';
/** A combat column's content: either big row may be missing (a building without a weapon). */
export interface Combat {
  atk?: BigStat;
  arm?: BigStat;
  rows: StatRow[];
}
/** A number as the panel writes it: at most `dp` decimals, no trailing zeros. */
export const fmt = (v: number, dp = 1): string => String(+v.toFixed(dp));
const F_INT: StatFmt = { dp: 0 };
const F_ONE: StatFmt = { dp: 1 };
const F_SPD: StatFmt = { dp: 2 };
const F_RATE: StatFmt = { dp: 2, unit: 's', lowerBetter: true };
const F_PCT: StatFmt = { pct: true };
/** A table row from breakdown b, with an optional note above its source rows. */
function row(label: string, b: StatBreakdown, f: StatFmt, tip?: () => readonly string[]): StatRow {
  const s = shownStat(b, f);
  return { label, value: s.value, delta: s.delta, bad: s.bad, tip, rows: s.rows };
}
function atkStat(b: StatBreakdown, atk: AtkType, extra: readonly string[] = []): BigStat {
  const s = shownStat(b, b.parts.some((p) => p.label === t`军团锻造`) ? F_ONE : F_INT);
  return {
    icon: `atk:${atk}`,
    label: t`攻击`,
    ...s,
    tip: t`攻击 · ${ATK_NAME[atk]}`,
    lines: () => [...atkMatrixLines(atk), ...extra],
  };
}
function armStat(b: StatBreakdown, type: ArmorType): BigStat {
  const s = shownStat(b, F_ONE);
  return {
    icon: `arm:${type}`,
    label: t`护甲`,
    ...s,
    tip: t`护甲 · ${ARMOR_NAME[type]}`,
    lines: () => [b.final ? t`普通与溅射伤害减免 ${pctOf(1 - armorCut(b.final))}` : t`没有数值护甲`],
  };
}
/** The 击杀 row: a soldier's tip names its rank and the kills to the next one. */
function killsRow(s: Soldier): StatRow {
  if (s.def.hero || s.def.summon) return { label: t`击杀`, value: String(s.kills), tip: () => [t`本局击杀的敌人`] };
  const r = rankOf(s.kills);
  const next = RANKS[r] as (typeof RANKS)[number] | undefined;
  const now = r ? t`军衔 ${RANKS[r - 1].name}` : t`还没有军衔`;
  const lines = [now, next ? t`再击杀 ${next.kills - s.kills} 名升为${next.name}` : t`已是最高军衔`];
  return { label: t`击杀`, value: String(s.kills), tip: () => lines };
}
function onHitLines(s: Soldier): string[] {
  const lines: string[] = [];
  if (s.def.hero && s.def.melee && hasPowerSplash()) lines.push(t`近战溅射 · 普攻伤害的 ${WAVE.splash * 100}%`);
  for (const key of ['splash', 'recovery'] as const) {
    if (!s.def[key]) continue;
    const b = onHitBreakdown(s, key);
    lines.push(`${key === 'splash' ? t`近战溅射` : t`命中回血`} +${fmt(b.final, 2)}`);
    for (const p of b.parts) lines.push(`${p.label} +${fmt(p.delta, 2)}`);
  }
  return lines;
}
/** A soldier's or the hero's columns: plain values in white, every bonus or penalty beside them. */
export function soldierCombat(s: Soldier, order: OrderKind): Combat {
  const d = s.def;
  const rate = rateBreakdown(s);
  const rows: StatRow[] = [
    row(t`射程`, rangeBreakdown(s), F_ONE, () => [RANGE_NOTE]),
    row(t`攻速`, rate, F_RATE, () => [t`每 ${fmt(rate.final, 2)} 秒攻击一次`]),
    row(t`移速`, spdBreakdown(s), F_SPD, () => [t`上坡更慢`]),
    row(t`视野`, sightBreakdown(s), F_ONE, () => [SIGHT_NOTE]),
  ];
  if (d.guest) rows.push(guardMove(d.guest.id, memberOf(s), fighterOf(s)));
  const crit = critBreakdown(s);
  if (crit.final > 0) {
    const mul = critMulOf(s, crit.final);
    rows.push(row(t`暴击`, crit, F_PCT, () => [t`暴击造成 ${fmt(mul, 2)} 倍伤害`]));
  }
  if (d.evade) rows.push({ label: t`闪避`, value: pctOf(d.evade), tip: () => [evadeNote(d.evade ?? 0)] });
  const amp = ampBreakdown(s);
  if (Math.abs(amp.final) > 1e-6) {
    const tip = () => [t`普攻伤害的总加成，已计入上方的攻击`];
    rows.push({
      label: t`增伤`,
      value: `${amp.final > 0 ? '+' : ''}${pctOf(amp.final)}`,
      bad: amp.final < 0,
      tip,
      rows: shownStat(amp, F_PCT).rows,
    });
  }
  rows.push(killsRow(s), { label: t`状态`, value: ORDER_NAME[order], tip: () => [ORDER_NOTE[order]] });
  return {
    atk: atkStat(atkBreakdown(s), d.atkType, onHitLines(s)),
    arm: armStat(armorBreakdown(s), d.armorType),
    rows,
  };
}
/** Zombie i's columns: its hit and pace as night, rank and slows change them. */
export function zombieCombat(i: number): Combat {
  const acid = Z.rank[i] === ZRANK.spitter;
  const witch = Z.rank[i] === ZRANK.witch;
  const zt = enemyType(i, witch, acid);
  const lord = statsOf(Z.rank[i]);
  const asleep = Z.state[i] === ZSTATE.dormant;
  const attack = zAtkBreakdown(i);
  const building = zt.bdmg * zBldPow(i);
  const extra = attackNotes(witch, acid, building, attack.final);
  const rows: StatRow[] = [
    { label: t`攻速`, value: `${zt.atk}s`, tip: () => [t`每 ${zt.atk} 秒攻击一次`] },
    row(t`移速`, zSpdBreakdown(i), F_SPD, () => [t`夜晚、军衔和减速都会改变`]),
  ];
  const father = Z.rank[i] === ZRANK.father;
  const range = enemyRange(i);
  if (range) rows.push({ label: t`射程`, value: t`${range} 米`, tip: () => [t`远程攻击的最远距离`] });
  if (father) {
    const v = verseAt(asleep ? 0 : enemyClock(i));
    rows[0] = {
      label: t`招式`,
      value: v.skill.name,
      tip: () => [t`泣血 · 单体直击`, t`棘骨长廊 · 沿线骨刺`, t`引魂归心 · 汲取生命`, t`永夜葬钟 · 范围重击`],
    };
  }
  const actor = hostType(Z.host[i]);
  if (actor) {
    const move = actor.moves[G.cohorts[Z.id[i]]?.move] ?? actor.moves[0];
    rows[0] = {
      label: t`招式`,
      value: tr(move.skill.name),
      tip: () => [
        t`基础伤害 × ${fmt(hostDamage(G.diff), 2)}，对建筑再 × 0.45`,
        tr(actor.passive?.text ?? actor.name),
        ...actor.moves.map((m) => `${tr(m.skill.name)} ${m.skill.text ? tr(m.skill.text) : m.skill.amount}`),
      ],
    };
  }
  const guard = guardOf(Z.rank[i]);
  if (lord) rows[0] = guard ? guardMove(guard, wildOf(i), machineIn(i)) : lordMove(Z.rank[i]);
  if (zt.evade) rows.push({ label: t`闪避`, value: pctOf(zt.evade), tip: () => [evadeNote(zt.evade ?? 0)] });
  rows.push({
    label: t`状态`,
    value: asleep ? t`沉睡` : t`进攻`,
    tip: () => [asleep ? t`听到枪声、火声或有人靠近会惊醒` : t`正在进攻`],
  });
  const armour = lord?.armor ?? zt.armor ?? 0;
  const arm = { base: armour, final: armour, parts: [] };
  return { atk: atkStat(attack, father ? 'magic' : zt.atkType, extra), arm: armStat(arm, zt.armorType), rows };
}
/** Income, population and the special rule of a building, as table rows. */
function buildingRows(b: Building): StatRow[] {
  const d = b.def;
  const out: StatRow[] = [];
  const ig = b.st.ig ?? d.ig ?? 0;
  const iw = b.st.iw ?? d.iw ?? 0;
  const pop = b.st.pop ?? d.pop ?? 0;
  if (ig) out.push({ label: t`金币`, value: `+${ig}`, tip: () => [t`每 ${ECO_TICK} 秒`] });
  if (iw || d.key === 'saw')
    out.push({ label: t`木材`, value: `+${d.key === 'saw' ? b.woodRate : iw}`, tip: () => [t`每 ${ECO_TICK} 秒`] });
  if (d.key === 'saw')
    out.push({
      label: t`林木`,
      value: String(b.trees.length),
      tip: () => [
        t`${BLD_RULES.sawReach} 米内的树，每 ${BLD_RULES.treesPerWood} 棵 +1 木（最多 +${BLD_RULES.sawWood}）`,
      ],
    });
  if (pop) out.push({ label: t`人口`, value: `+${pop}`, tip: () => [t`提高人口上限`] });
  if (d.sight) out.push({ label: t`视野`, value: fmt(d.sight), tip: () => [t`能看清的距离，米`] });
  return out;
}
/** A building's weapon rows (range, rate, splash, arrows). */
function weaponRows(b: Building): StatRow[] {
  const rate = bldRateBreakdown(b);
  const rows = [
    row(t`射程`, bldRangeBreakdown(b), F_ONE, () => [RANGE_NOTE]),
    row(t`攻速`, rate, F_RATE, () => [t`每 ${fmt(rate.final, 2)} 秒攻击一次`]),
  ];
  const splash = bldSplashBreakdown(b);
  if (splash.final > 0) rows.push(row(t`溅射`, splash, F_ONE, () => [t`命中点周围这么多米内的敌人一起受伤`]));
  const arrows = bldArrowsBreakdown(b);
  if (b.def.key === 'tower' && arrows.final > 1) rows.push(row(t`箭数`, arrows, F_INT, () => [t`每次射出的箭`]));
  return rows;
}
/** A building's fortified armour: the word, and the cut its garrison and the wall set give. */
function bldArmStat(b: Building): BigStat {
  const take = bldTakeBreakdown(b);
  const s = shownStat(take, { pct: true, lowerBetter: true });
  const type = b.def.armorType ?? BUILDING_ARMOR;
  return {
    icon: `arm:${type}`,
    label: t`护甲`,
    value: b.def.armor ? `${ARMOR_NAME[type]} ${b.def.armor}` : ARMOR_NAME[type],
    delta: s.delta,
    bad: s.bad,
    tip: t`护甲 · ${ARMOR_NAME[type]}`,
    lines: () => [buildingInfo(b.def), ...(s.delta ? [t`受到的伤害 ${s.delta}`] : [])],
    rows: s.rows,
  };
}
/** A building's columns: its weapon with every bonus beside it, its fortified armour, then its rows. */
export function buildingCombat(b: Building): Combat {
  let atk: BigStat | undefined;
  const rows: StatRow[] = [];
  if ((b.st.range ?? 0) > 0) {
    const extra = b.st.minRange ? [t`近处盲区 ${b.st.minRange} 米`] : [];
    atk = atkStat(bldAtkBreakdown(b), b.st.atkType ?? b.def.atkType ?? 'normal', extra);
    rows.push(...weaponRows(b));
  }
  return { atk, arm: bldArmStat(b), rows: [...rows, ...buildingRows(b)] };
}
/** The garrison tip: range and damage only for a building with its own weapon (b.st.range), the cut taken always. */
export function garrisonLines(b: Building): string[] {
  const n = Math.max(1, b.garN);
  const cut = t`受到伤害 -${Math.round(n * GARRISON.armor * 100)}%`;
  const each = b.st.range ? t`射程 +${n * GARRISON.range}、攻击 +${n * GARRISON.dmg}、${cut}` : cut;
  return [
    b.garN ? t`当前加成：${each}` : t`每名驻军：${each}`,
    t`驻军用自己的武器射击，射程 +${GARRISON.shotRange}`,
    t`着火时自动撤出`,
  ];
}
function enemyRange(i: number): number {
  if (Z.host[i]) return hostType(Z.host[i])?.range ?? 0;
  const lord = statsOf(Z.rank[i]);
  if (lord) return lord.range;
  return Z.rank[i] === ZRANK.spitter ? SPITTER.range : siegeRange(Z.rank[i]);
}
function enemyClock(i: number): number {
  return Z.tgt[i] < -1 ? 0 : Z.mt[i];
}
function enemyType(i: number, witch: boolean, acid: boolean): ZombieType {
  const unit = hostType(Z.host[i]);
  if (unit)
    return {
      ...ZT[Z.type[i]],
      bdmg: unit.moves[0].skill.amount * hostDamage(G.diff, true),
      atk: unit.moves[0].duration,
    };
  return witch
    ? { ...ZT[Z.type[i]], ...WITCH, armorType: 'light' }
    : acid
      ? { ...ZT[Z.type[i]], ...SPITTER, atkType: 'magic', armorType: 'light', bdmg: 0 }
      : ZT[Z.type[i]];
}
function attackNotes(witch: boolean, acid: boolean, building: number, final: number): string[] {
  if (witch) return [t`每 8 秒复活 6 米内至多 3 具尸体，每波上限 30`];
  if (acid) return [t`只攻击士兵和英雄，可越墙`];
  return building !== final ? [t`对建筑攻击 ${Math.round(building)}`] : [];
}
