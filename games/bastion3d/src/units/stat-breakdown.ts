// Where a soldier's or the hero's live stats come from: base, final and each source's share, built from the same
// modifier functions the sim uses (stat-mods.ts, combat-stats.ts, units.ts). Panels show these, never own formulas.
import { DOMAIN } from '../data/domains.ts';
import { HERO } from '../data/hero.ts';
import { NIGHT } from '../data/night.ts';
import { SPECIALTY, TECH_DEF } from '../data/research.ts';
import { SETS } from '../data/sets.ts';
import { PERK_VAL, SKILL } from '../data/skills.ts';
import { STATUS } from '../data/status.ts';
import { STREAK_TIERS } from '../data/streak.ts';
import { DOCTRINE_FX } from '../data/studies.ts';
import type { TalentDef, TalentPerk } from '../data/talents.ts';
import { BLOOD_THIRST } from '../data/thornwood-skills.ts';
import { TRIAL_RULES } from '../data/trials.ts';
import { RANKS, UDEF, type UnitDef } from '../data/units.ts';
import { WEATHER_SIM } from '../data/weather-sim.ts';
import { gearStats, gearTitle } from '../gear/gear.ts';
import { skillGear } from '../gear/skill-gear.ts';
import { heroBaseDef } from '../heroes/hero.ts';
import { hasPerk } from '../heroes/hero-perks.ts';
import { auraRate } from '../heroes/hero-skills.ts';
import { inMendAura, mendBoostHps } from '../heroes/iron-skills.ts';
import { deathAuraHps, deathAuraRate, deathAuraSpeed, inDeathAura } from '../heroes/lich-skills.ts';
import { t, tr } from '../i18n/t.ts';
import { streakMul, techArmorAdd, techDmgMul, techRateMul } from '../meta/tech-bonuses.ts';
import { domainBoon } from '../scenario/domain-won.ts';
import { G, heroKindDef, ruleOn, sight, soldierSpd } from '../sim/game-state.ts';
import { runeSpdMul, soldierSpeedMul } from '../world/slope-speed.ts';
import { brokenArmor, drainedSpeed, healingBonus, healingPenalty } from './ailments.ts';
import { armyAuraRate } from './army-aura.ts';
import { campHps } from './camp-heal.ts';
import { critChance } from './combat-stats.ts';
import { rankOf, veteranDef } from './soldier-rank.ts';
import {
  avatarMul,
  forgedDmg,
  forgedRate,
  runeDmgMul,
  runeRateMul,
  shotDmg,
  soldierRange,
  soldierRate,
} from './stat-mods.ts';
import { inheritedDmg } from './troop-state.ts';
import { restHps } from './unit-orders.ts';
import { guarded, type Soldier, soldierArmor } from './units.ts';

/** One source's share of a stat: what it adds (or takes, below zero) to the running value. */
export interface StatPart {
  label: string;
  delta: number;
}

/** A stat as the sim uses it now: `base` (the plain unit), `final` and the sources in between. */
export interface StatBreakdown {
  base: number;
  final: number;
  parts: StatPart[];
}

/** Collects parts while it walks from the base value to the final one. */
export class StatAcc {
  readonly base: number;
  v: number;
  readonly parts: StatPart[] = [];
  constructor(base: number) {
    this.base = base;
    this.v = base;
  }
  /** Adds `d` under `label` (nothing when it is zero). */
  add(label: string, d: number): this {
    if (Math.abs(d) > 1e-9) this.parts.push({ label, delta: d });
    this.v += d;
    return this;
  }
  /** Multiplies the running value by `f` under `label`. */
  mul(label: string, f: number): this {
    return this.add(label, this.v * f - this.v);
  }
  /** The breakdown, ending at the value the sim uses (`final`). */
  done(final: number): StatBreakdown {
    return { base: this.base, final, parts: this.parts };
  }
}

/** The weapon tech's label at its level. */
export const techLabel = (k: keyof typeof TECH_DEF): string =>
  t`${TECH_DEF[k].name} ${G.tech[k]} 级${G.spec[k] === undefined ? '' : ` · ${SPECIALTY[k][G.spec[k]]}`}`;

const WEATHER_LABEL = { clear: t`晴天`, rain: t`雨天`, snow: t`雪天`, fog: t`雾天` } as const;

/** The map's weather as a part label. */
export const weatherLabel = (): string => WEATHER_LABEL[G.map.weather];

/** Sight factors (weather, night, the dark trial) on a range: what sight() multiplies by. */
export function sightParts(a: StatAcc): StatAcc {
  a.mul(weatherLabel(), WEATHER_SIM[G.map.weather].sight);
  if (!G.night) return a;
  a.mul(G.doctrines.beacon ? t`夜晚 · 哨火` : t`夜晚`, G.doctrines.beacon ? DOCTRINE_FX.beacon.sight : NIGHT.sight);
  return ruleOn('dark') ? a.mul(t`试炼 更暗的夜`, TRIAL_RULES.dark.mul) : a;
}

/** The plain def soldier s grows from: the hero's levelled base, else its kind's table row. */
const plainDef = (s: Soldier): UnitDef => (s.def.hero ? heroBaseDef() : UDEF[s.def.key]);

/** Label of what lifts s's own def above its plain one: gear and talents, a summon's skill level or a rank. */
function ownLabel(s: Soldier): string {
  if (s.def.hero) return t`装备、天赋与镶嵌`;
  if (s.def.summon) return t`技能等级`;
  const r = rankOf(s.kills);
  return r ? t`军衔 ${RANKS[r - 1].name}` : t`强化`;
}

/** Label of the picked talent granting `perk`. */
function perkLabel(perk: TalentPerk): string {
  const tiers = heroKindDef().talents;
  for (let ti = 0; ti < tiers.length; ti++) {
    const p = tiers[ti].picks[G.hero.talents[ti]] as TalentDef | undefined;
    if (p?.perk === perk) return t`天赋 ${tr(p.name)}`;
  }
  return t`天赋`;
}

/** Secondary effects shown alongside the hero's attack, separate from single-target damage. */
export function onHitBreakdown(s: Soldier, key: 'splash' | 'recovery'): StatBreakdown {
  const a = new StatAcc(0);
  for (let i = 0; i < HERO.slots; i++) {
    const g = G.hero.items[i];
    if (g && typeof g === 'object') a.add(gearTitle(g), gearStats(g)[key]);
  }
  return a.done(s.def[key] ?? 0);
}

/** Damage of one plain hit (no crit). */
export function atkBreakdown(s: Soldier): StatBreakdown {
  const base = plainDef(s);
  const ranked = s.def.boost ? veteranDef(base, rankOf(s.kills)).dmg : s.def.dmg;
  const a = new StatAcc(base.dmg).add(ownLabel(s), ranked - base.dmg).add(t`强化`, s.def.dmg - ranked);
  for (const [label, k] of dmgFactors(s)) a.mul(label, k);
  return a.done(shotDmg(s, s.def.dmg));
}

/** The damage factors shotDmg applies to soldier s, with their labels (factors of 1 included). */
function dmgFactors(s: Soldier): [string, number][] {
  const out: [string, number][] = [[techLabel('weapon'), techDmgMul()]];
  if (G.streakTier >= 0) out.push([t`连杀 ${STREAK_TIERS[G.streakTier].name}`, streakMul()]);
  out.push([perkLabel('avatar'), avatarMul(s)]);
  out.push([STATUS.dmg2x.name, runeDmgMul()], [t`军团锻造`, forgedDmg(s)]);
  out.push([DOMAIN.canyon.name, 1 + domainBoon('canyon')]);
  out.push([t`强化`, inheritedDmg(s.battle)]);
  return out;
}

/** 增伤: how much the damage factors raise every hit of soldier s (0: none), each source as its own share. */
export function ampBreakdown(s: Soldier): StatBreakdown {
  const a = new StatAcc(0);
  let k = 1;
  for (const [label, f] of dmgFactors(s)) {
    a.add(label, k * f - k);
    k *= f;
  }
  return a.done(k - 1);
}

/** Seconds between attacks. */
export function rateBreakdown(s: Soldier): StatBreakdown {
  const base = plainDef(s);
  const a = new StatAcc(base.rate).add(s.def.boost ? t`强化` : ownLabel(s), s.def.rate - base.rate);
  const aura = auraRate(s);
  if (aura < 1) a.mul(G.hero.skills.aura ? SKILL.aura.name : SKILL.bloodlust.name, aura);
  a.mul(SKILL.deathaura.name, deathAuraRate(s));
  a.mul(STATUS.haste.name, runeRateMul());
  a.mul(techLabel('weapon'), techRateMul()).mul(t`军团锻造`, forgedRate(s));
  a.mul(t`加速`, armyAuraRate(s));
  return a.done(soldierRate(s));
}

/** Reach of its attacks. */
export function rangeBreakdown(s: Soldier): StatBreakdown {
  const base = plainDef(s);
  const a = sightParts(new StatAcc(base.range).add(s.def.boost ? t`强化` : ownLabel(s), s.def.range - base.range));
  return a.done(soldierRange(s));
}

/** Odds that a hit crits (capped like combat-stats.ts critChance). */
export function critBreakdown(s: Soldier): StatBreakdown {
  const base = plainDef(s).crit ?? 0;
  const ranked = (s.def.boost ? veteranDef(plainDef(s), rankOf(s.kills)) : s.def).crit ?? 0;
  const a = new StatAcc(base).add(ownLabel(s), ranked - base).add(t`强化`, (s.def.crit ?? 0) - ranked);
  if (s.def.hero) {
    const iLv = G.hero.skills.instinct;
    if (iLv) a.add(SKILL.instinct.name, SKILL.instinct.chance[iLv - 1] + skillGear('instinct'));
    const cLv = G.hero.skills.critstrike;
    if (cLv) a.add(SKILL.critstrike.name, SKILL.critstrike.chance[cLv - 1] + skillGear('critstrike'));
  }
  if (hasPerk('auraCrit') && auraRate(s) < 1) a.add(perkLabel('auraCrit'), PERK_VAL.auraCrit);
  const final = critChance(s.def, s);
  return a.add(t`上限`, final - a.v).done(final);
}

/** Armor against hits: own (gear, armor tech), plus the wall guards' set while guarded. */
export function armorBreakdown(s: Soldier): StatBreakdown {
  const base = plainDef(s).armor ?? 0;
  const own = (s.def.armor ?? 0) - base;
  const tech = s.def.hero || s.def.summon ? 0 : techArmorAdd();
  const a = new StatAcc(base).add(techLabel('armor'), tech).add(s.def.boost ? t`强化` : ownLabel(s), own - tech);
  if (guarded(s)) a.add(t`${SETS.wall.name}套装 3 件`, SETS.wall.armor);
  a.add(STATUS.sundered.name, -brokenArmor(s));
  return a.done(soldierArmor(s));
}

/** Walking speed on flat ground (slopes slow it further as it walks). */
export function spdBreakdown(s: Soldier): StatBreakdown {
  const base = plainDef(s);
  const a = new StatAcc(base.spd).add(s.def.boost ? t`强化` : ownLabel(s), s.def.spd - base.spd);
  a.mul(weatherLabel(), soldierSpd());
  a.mul(SKILL.deathaura.name, deathAuraSpeed(s));
  a.mul(BLOOD_THIRST.name, drainedSpeed(s));
  a.mul(STATUS.haste.name, runeSpdMul());
  if (s.def.hero && G.hero.st.windwalk > 0) a.mul(SKILL.windwalk.name, SKILL.windwalk.spd);
  if (s.def.hero && G.hero.st.bladestorm > 0) a.mul(SKILL.bladestorm.name, SKILL.bladestorm.spd);
  return a.done(s.def.spd * soldierSpeedMul(s));
}

/** Health per second while hurt: own regen and the hero's healing auras. */
export function regenBreakdown(s: Soldier): StatBreakdown {
  const base = plainDef(s).regen;
  const a = new StatAcc(base).add(ownLabel(s), s.def.regen - base);
  if (inDeathAura(s)) a.add(SKILL.deathaura.name, deathAuraHps());
  if (inMendAura(s.x, s.z)) a.add(perkLabel('mendBoost'), mendBoostHps());
  a.add(DOMAIN.grove.name, domainBoon('grove'));
  a.add(t`营地休整`, campHps(s)).add(t`撤退休整`, restHps(s)).mul(t`强化`, healingBonus(s));
  a.mul(BLOOD_THIRST.name, healingPenalty(s));
  return a.done(a.v);
}

/** How far it sees (the fog of war): own sight × the sight factor, as vision.ts stamps it. */
export function sightBreakdown(s: Soldier): StatBreakdown {
  const base = plainDef(s);
  const a = sightParts(new StatAcc(base.sight).add(ownLabel(s), s.def.sight - base.sight));
  return a.done(s.def.sight * sight());
}
