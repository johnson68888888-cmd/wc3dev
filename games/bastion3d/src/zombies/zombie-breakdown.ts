// Where a zombie's live hit and walking speed come from (elite or camp, night, weather, slow, ram): base, final and
// each source's share, built from the factors the sim uses (zombie-power.ts), and its 战力 from them. The selection
// panel shows these.

import { bossPace } from '../boss/boss-state.ts';
import { fatherEnraged, fatherPower, inHell } from '../boss/hell.ts';
import { MOUNTAIN_LORD } from '../data/caldera.ts';
import { CAMPS } from '../data/camps.ts';
import { FATHER } from '../data/father.ts';
import { ELITE, NIGHT } from '../data/night.ts';
import { RAM } from '../data/ram.ts';
import { STATUS } from '../data/status.ts';
import { SPITTER, siegeRange, type ZombieType, ZRANK, ZT, ZTYPE } from '../data/zombies.ts';
import { G, zombieSpd } from '../sim/game-state.ts';
import { defPower } from '../units/power.ts';
import { StatAcc, type StatBreakdown, weatherLabel } from '../units/stat-breakdown.ts';
import { slowSpeed } from './status.ts';
import { ZRANK_SPD, zArmor, zShownPow, zWalkK } from './zombie-power.ts';
import { Z } from './zombies.ts';

/** Elite kind or camp tier of zombie i, and its hit factor (1: neither). */
function rankPow(i: number): [string, number] {
  if (Z.rank[i] === ZRANK.father && inHell()) return [fatherEnraged(i) ? '地狱 · 狂怒' : '地狱 · 终局', fatherPower(i)];
  const e = ELITE[Z.rank[i]];
  if (e) return [e.name, e.pow];
  const c = Z.camp[i] > 0 ? G.camps[Z.camp[i] - 1] : undefined;
  return c ? [CAMPS.tiers[c.tier].name, CAMPS.tiers[c.tier].pow] : ['', 1];
}

/** Damage of one hit on a soldier (the boss: its plain slam). */
export function zAtkBreakdown(i: number): StatBreakdown {
  const t = ZT[Z.type[i]];
  const base = Z.rank[i] === ZRANK.witch ? 0 : Z.rank[i] === ZRANK.spitter ? SPITTER.dmg : t.dmg;
  if (Z.rank[i] === ZRANK.caldera) return new StatAcc(MOUNTAIN_LORD.dmg).done(MOUNTAIN_LORD.dmg);
  const a = new StatAcc(base);
  if (Z.type[i] !== ZTYPE.boss) {
    const [label, p] = rankPow(i);
    a.mul(label, p);
    if (G.night) a.mul('夜晚', NIGHT.dmg);
  }
  return a.done(base * zShownPow(i));
}

/** Walking speed on flat ground: slowed, night and weather, a ram's pace; the boss only enrages (boss.ts walk). */
export function zSpdBreakdown(i: number): StatBreakdown {
  const t = ZT[Z.type[i]];
  const a = new StatAcc(Z.rank[i] === ZRANK.caldera ? MOUNTAIN_LORD.spd : t.spd);
  if (Z.type[i] === ZTYPE.boss) return a.mul('第三阶段 狂暴', bossPace()).done(t.spd * bossPace());
  if (Z.slow[i] > 0) a.mul(STATUS.slow.name, slowSpeed(i));
  if (G.night) a.mul('夜晚', NIGHT.spd);
  a.mul(weatherLabel(), zombieSpd());
  if (Z.rank[i] === ZRANK.father) a.mul(FATHER.name, FATHER.pace);
  if (Z.rank[i] === ZRANK.witch) a.mul('唤尸骨巫', ZRANK_SPD[ZRANK.witch]);
  if (Z.rank[i] === ZRANK.spitter) a.mul(SPITTER.name, ZRANK_SPD[ZRANK.spitter]);
  if (Z.rank[i] === ZRANK.ram) a.mul(RAM.name, RAM.spd);
  return a.done((Z.slow[i] > 0 ? t.spd * slowSpeed(i) : t.spd) * zWalkK() * ZRANK_SPD[Z.rank[i]]);
}

/** Zombie i's 战力 (units/power.ts) from its live hit, full health, armour, evasion and pace; melee. */
export function zombiePower(i: number): number {
  const t: ZombieType = ZT[Z.type[i]];
  const d = {
    dmg: zAtkBreakdown(i).final,
    rate: Z.rank[i] === ZRANK.spitter ? SPITTER.atk : t.atk,
    range: Z.rank[i] === ZRANK.spitter ? SPITTER.range : siegeRange(Z.rank[i]),
    hp: Z.mhp[i],
    spd: zSpdBreakdown(i).final,
  };
  if (Z.rank[i] === ZRANK.caldera) {
    d.rate = MOUNTAIN_LORD.rate;
    d.range = MOUNTAIN_LORD.range;
  }
  return Math.round(defPower({ ...d, armor: zArmor(i), evade: t.evade }));
}
