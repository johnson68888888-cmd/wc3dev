// Where a building's live weapon, cover and healing come from: base, final and each source's share, built from the
// modifier functions the sim uses (bld-mods.ts, repair.ts, iron-skills.ts). Panels show these.
import { hordeRefined } from '../ai/horde-economy.ts';
import { DOMAIN } from '../data/domains.ts';
import { SETS } from '../data/sets.ts';
import { SKILL } from '../data/skills.ts';
import { GARRISON } from '../data/units.ts';
import { inMendAura, mendHps } from '../heroes/iron-skills.ts';
import { t } from '../i18n/t.ts';
import { legionDmg, legionRate, techBldRange, techDmgMul, techRateMul } from '../meta/tech-bonuses.ts';
import { domainBoon } from '../scenario/domain-won.ts';
import { HUMAN } from '../sim/faction.ts';
import { StatAcc, type StatBreakdown, sightParts, techLabel } from '../units/stat-breakdown.ts';
import { bldDmg, bldRange, bldRate, bldSplash, garrisonTake, towerExtra, wallSetTake } from './bld-mods.ts';
import type { Building } from './buildings.ts';
import { repairRate, repairSlowed } from './repair.ts';

const GAR = t`驻军`;

/** Damage of one shot. */
export function bldAtkBreakdown(b: Building): StatBreakdown {
  const a = new StatAcc(b.st.dmg ?? 0).add(GAR, GARRISON.dmg * b.garN);
  if (b.f === HUMAN)
    a.mul(techLabel('weapon'), techDmgMul())
      .mul(t`军团锻造`, legionDmg())
      .mul(DOMAIN.sky.name, 1 + domainBoon('sky'));
  else a.mul(t`尸潮精研`, hordeRefined(b.f, 'weapon'));
  return a.done(bldDmg(b));
}

export function bldRateBreakdown(b: Building): StatBreakdown {
  const a = new StatAcc(b.st.rate ?? 1);
  if (b.f === HUMAN) a.mul(techLabel('weapon'), techRateMul()).mul(t`军团锻造`, legionRate());
  return a.done(bldRate(b));
}

/** Weapon reach. */
export function bldRangeBreakdown(b: Building): StatBreakdown {
  const a = new StatAcc(b.st.range ?? 0)
    .add(GAR, GARRISON.range * b.garN)
    .add(techLabel('fort'), b.f === HUMAN ? techBldRange() : 0);
  return sightParts(a).done(bldRange(b));
}

/** Splash radius of a shot. */
export function bldSplashBreakdown(b: Building): StatBreakdown {
  const a = new StatAcc(b.st.splash ?? 0);
  return a.done(bldSplash(b));
}

/** Arrows a tower looses per shot (only towers fire extra arrows: building-step.ts fireTower). */
export function bldArrowsBreakdown(b: Building): StatBreakdown {
  const a = new StatAcc(b.st.multi ?? 1);
  return a.done(1 + towerExtra(b));
}

/** Share of each hit the building takes after its cover (its material and the hit's type aside). */
export function bldTakeBreakdown(b: Building): StatBreakdown {
  const a = new StatAcc(1).mul(GAR, garrisonTake(b)).mul(t`${SETS.wall.name}套装 2 件`, wallSetTake());
  return a.done(garrisonTake(b) * wallSetTake());
}

/** Health per second it gains now: repairs, and the mending aura. */
export function bldRegenBreakdown(b: Building): StatBreakdown {
  const a = new StatAcc(0);
  if (b.rep > 0) a.add(repairSlowed(b) ? t`修理（受击减速）` : t`修理`, repairRate(b));
  if (b.done && inMendAura(b.x, b.z)) a.add(SKILL.mend.name, mendHps());
  return a.done(a.v);
}
