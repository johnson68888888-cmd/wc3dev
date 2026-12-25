// Where a zombie's live hit and walking speed come from (elite or camp, night, weather, slow, ram): base, final and
// each source's share, built from the factors the sim uses (zombie-power.ts), and its 战力 from them. The selection
// panel shows these.

import { bossPace } from '../boss/boss-state.ts';
import { fatherEnraged, fatherPower, inHell } from '../boss/hell.ts';
import { CAMPS, campTitle } from '../data/camps.ts';
import { hostDamage } from '../data/legion.ts';
import { statsOf } from '../data/lords.ts';
import { NIGHT } from '../data/night.ts';
import { STATUS } from '../data/status.ts';
import { BLOOD_THIRST } from '../data/thornwood-skills.ts';
import { ZRANK, ZTYPE } from '../data/zombies.ts';
import { t } from '../i18n/t.ts';
import { G, zombieSpd } from '../sim/game-state.ts';
import { drainedZombie } from '../thornwood/marks.ts';
import { defPower } from '../units/power.ts';
import { StatAcc, type StatBreakdown, weatherLabel } from '../units/stat-breakdown.ts';
import { slowSpeed } from './status.ts';
import { foeOf, zArmor, zShownPow, zWalkK } from './zombie-power.ts';
import { Z } from './zombies.ts';

/** Camp tier or last stand of zombie i, and its hit factor (1: neither). */
function rankPow(i: number): [string, number] {
  if (Z.rank[i] === ZRANK.father && inHell())
    return [fatherEnraged(i) ? t`地狱 · 狂怒` : t`地狱 · 终局`, fatherPower(i)];
  const c = Z.camp[i] > 0 ? G.camps[Z.camp[i] - 1] : undefined;
  return c ? [campTitle(c), CAMPS.tiers[c.tier].pow] : ['', 1];
}

/** Damage of one hit on a soldier (the boss: its plain slam). */
export function zAtkBreakdown(i: number): StatBreakdown {
  const { dmg } = foeOf(i);
  if (Z.host[i]) {
    const amount = dmg * hostDamage(G.diff);
    return new StatAcc(amount).done(amount * zShownPow(i));
  }
  const a = new StatAcc(dmg);
  if (statsOf(Z.rank[i])) return a.done(dmg);
  if (Z.type[i] !== ZTYPE.boss) {
    const [label, p] = rankPow(i);
    a.mul(label, p);
    if (G.night) a.mul(t`夜晚`, NIGHT.dmg);
  }
  return a.done(dmg * zShownPow(i));
}

/** Walking speed on flat ground: slowed, night and weather, a ram's pace; the boss only enrages (boss.ts walk). */
export function zSpdBreakdown(i: number): StatBreakdown {
  const { spd } = foeOf(i);
  const a = new StatAcc(spd);
  if (Z.type[i] === ZTYPE.boss) return a.mul(t`第三阶段 狂暴`, bossPace()).done(spd * bossPace());
  if (Z.slow[i] > 0) a.mul(STATUS.slow.name, slowSpeed(i));
  const drain = drainedZombie(i) ? BLOOD_THIRST.spd : 1;
  if (drain < 1) a.mul(STATUS.drained.name, drain);
  if (G.night) a.mul(t`夜晚`, NIGHT.spd);
  a.mul(weatherLabel(), zombieSpd());
  return a.done(spd * (Z.slow[i] > 0 ? slowSpeed(i) : 1) * drain * zWalkK());
}

/** Zombie i's 战力 (units/power.ts) from its live hit, full health, armour, evasion and pace; melee. */
export function zombiePower(i: number): number {
  const { rate, range, evade } = foeOf(i);
  const live = { dmg: zAtkBreakdown(i).final, hp: Z.mhp[i], spd: zSpdBreakdown(i).final, armor: zArmor(i) };
  return Math.round(defPower({ ...live, rate, range, evade }));
}
