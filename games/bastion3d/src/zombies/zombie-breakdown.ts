// Where a zombie's live hit and walking speed come from (elite or camp, night, weather, slow, ram): base, final and
// each source's share, built from the factors the sim uses (zombie-power.ts). The selection panel shows these.
import { bossPace } from '../boss/boss-state.ts';
import { CAMPS } from '../data/camps.ts';
import { ELITE, NIGHT } from '../data/night.ts';
import { RAM } from '../data/ram.ts';
import { SKILL } from '../data/skills.ts';
import { STATUS } from '../data/status.ts';
import { ZRANK, ZT, ZTYPE } from '../data/zombies.ts';
import { G, zombieSpd } from '../sim/game-state.ts';
import { StatAcc, type StatBreakdown, weatherLabel } from '../units/stat-breakdown.ts';
import { ZRANK_SPD, zShownPow, zWalkK } from './zombie-power.ts';
import { Z } from './zombies.ts';

/** Elite kind or camp tier of zombie i, and its hit factor (1: neither). */
function rankPow(i: number): [string, number] {
  const e = ELITE[Z.rank[i]];
  if (e) return [e.name, e.pow];
  const c = Z.camp[i] > 0 ? G.camps[Z.camp[i] - 1] : undefined;
  return c ? [CAMPS.tiers[c.tier].name, CAMPS.tiers[c.tier].pow] : ['', 1];
}

/** Damage of one hit on a soldier (the boss: its plain slam). */
export function zAtkBreakdown(i: number): StatBreakdown {
  const t = ZT[Z.type[i]];
  const a = new StatAcc(t.dmg);
  if (Z.type[i] !== ZTYPE.boss) {
    const [label, p] = rankPow(i);
    a.mul(label, p);
    if (G.night) a.mul('夜晚', NIGHT.dmg);
  }
  return a.done(t.dmg * zShownPow(i));
}

/** Walking speed on flat ground: slowed, night and weather, a ram's pace; the boss only enrages (boss.ts walk). */
export function zSpdBreakdown(i: number): StatBreakdown {
  const t = ZT[Z.type[i]];
  const a = new StatAcc(t.spd);
  if (Z.type[i] === ZTYPE.boss) return a.mul('第三阶段 狂暴', bossPace()).done(t.spd * bossPace());
  if (Z.slow[i] > 0) a.mul(STATUS.slow.name, SKILL.flare.slow);
  if (G.night) a.mul('夜晚', NIGHT.spd);
  a.mul(weatherLabel(), zombieSpd());
  if (Z.rank[i] === ZRANK.ram) a.mul(RAM.name, RAM.spd);
  return a.done((Z.slow[i] > 0 ? t.spd * SKILL.flare.slow : t.spd) * zWalkK() * ZRANK_SPD[Z.rank[i]]);
}
