// Where a zombie's live hit and walking speed come from (elite or camp, night, weather, slow, ram): base, final and
// each source's share, built from the factors the sim uses (zombie-power.ts), and its 战力 from them. The selection
// panel shows these.

import { bossPace } from '../boss/boss-state.ts';
import { fatherEnraged, fatherPower, inHell } from '../boss/hell.ts';
import { CAMPS, campTitle } from '../data/camps.ts';
import { FATHER } from '../data/father.ts';
import { hostDamage, hostType } from '../data/legion.ts';
import { statsOf } from '../data/lords.ts';
import { ELITE, NIGHT } from '../data/night.ts';
import { RAM } from '../data/ram.ts';
import { STATUS } from '../data/status.ts';
import { BLOOD_THIRST } from '../data/thornwood-skills.ts';
import { SPITTER, siegeRange, type ZombieType, ZRANK, ZT, ZTYPE } from '../data/zombies.ts';
import { t } from '../i18n/t.ts';
import { G, zombieSpd } from '../sim/game-state.ts';
import { drainedZombie } from '../thornwood/marks.ts';
import { defPower } from '../units/power.ts';
import { StatAcc, type StatBreakdown, weatherLabel } from '../units/stat-breakdown.ts';
import { slowSpeed } from './status.ts';
import { ZRANK_SPD, zArmor, zShownPow, zWalkK } from './zombie-power.ts';
import { Z } from './zombies.ts';

/** Elite kind or camp tier of zombie i, and its hit factor (1: neither). */
function rankPow(i: number): [string, number] {
  if (Z.rank[i] === ZRANK.father && inHell())
    return [fatherEnraged(i) ? t`地狱 · 狂怒` : t`地狱 · 终局`, fatherPower(i)];
  const e = ELITE[Z.rank[i]];
  if (e) return [e.name, e.pow];
  const c = Z.camp[i] > 0 ? G.camps[Z.camp[i] - 1] : undefined;
  return c ? [campTitle(c), CAMPS.tiers[c.tier].pow] : ['', 1];
}

/** Damage of one hit on a soldier (the boss: its plain slam). */
export function zAtkBreakdown(i: number): StatBreakdown {
  const zt = ZT[Z.type[i]];
  const unit = hostType(Z.host[i]);
  if (unit) {
    const amount = unit.moves[0].skill.amount * hostDamage(G.diff);
    return new StatAcc(amount).done(amount * zShownPow(i));
  }
  const base = Z.rank[i] === ZRANK.witch ? 0 : Z.rank[i] === ZRANK.spitter ? SPITTER.dmg : zt.dmg;
  const lord = statsOf(Z.rank[i]);
  if (lord) return new StatAcc(lord.dmg).done(lord.dmg);
  const a = new StatAcc(base);
  if (Z.type[i] !== ZTYPE.boss) {
    const [label, p] = rankPow(i);
    a.mul(label, p);
    if (G.night) a.mul(t`夜晚`, NIGHT.dmg);
  }
  return a.done(base * zShownPow(i));
}

/** Walking speed on flat ground: slowed, night and weather, a ram's pace; the boss only enrages (boss.ts walk). */
export function zSpdBreakdown(i: number): StatBreakdown {
  const zt = ZT[Z.type[i]];
  const speed = hostType(Z.host[i])?.speed ?? zt.spd;
  const a = new StatAcc(statsOf(Z.rank[i])?.spd ?? speed);
  if (Z.type[i] === ZTYPE.boss) return a.mul(t`第三阶段 狂暴`, bossPace()).done(zt.spd * bossPace());
  if (Z.slow[i] > 0) a.mul(STATUS.slow.name, slowSpeed(i));
  const drain = drainedZombie(i) ? BLOOD_THIRST.spd : 1;
  if (drain < 1) a.mul(STATUS.drained.name, drain);
  if (G.night) a.mul(t`夜晚`, NIGHT.spd);
  a.mul(weatherLabel(), zombieSpd());
  if (Z.rank[i] === ZRANK.father) a.mul(FATHER.name, FATHER.pace);
  if (Z.rank[i] === ZRANK.witch) a.mul(t`唤尸骨巫`, ZRANK_SPD[ZRANK.witch]);
  if (Z.rank[i] === ZRANK.spitter) a.mul(SPITTER.name, ZRANK_SPD[ZRANK.spitter]);
  if (Z.rank[i] === ZRANK.ram) a.mul(RAM.name, RAM.spd);
  return a.done((Z.slow[i] > 0 ? speed * slowSpeed(i) : speed) * drain * zWalkK() * ZRANK_SPD[Z.rank[i]]);
}

/** Zombie i's 战力 (units/power.ts) from its live hit, full health, armour, evasion and pace; melee. */
export function zombiePower(i: number): number {
  const zt: ZombieType = ZT[Z.type[i]];
  const d = {
    dmg: zAtkBreakdown(i).final,
    rate: hostType(Z.host[i])?.moves[0].duration ?? (Z.rank[i] === ZRANK.spitter ? SPITTER.atk : zt.atk),
    range: hostType(Z.host[i])?.range ?? (Z.rank[i] === ZRANK.spitter ? SPITTER.range : siegeRange(Z.rank[i])),
    hp: Z.mhp[i],
    spd: zSpdBreakdown(i).final,
  };
  const lord = statsOf(Z.rank[i]);
  if (lord) {
    d.rate = lord.rate;
    d.range = lord.range;
  }
  return Math.round(defPower({ ...d, armor: zArmor(i), evade: zt.evade }));
}
