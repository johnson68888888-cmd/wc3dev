// Elites and camp guards made tougher than their type: more hp, bigger, tinted red, harder hits (at night too); a
// wave's hp factor and the elite ranks.

import { hordeRefined, mutationBuilding } from '../ai/horde-economy.ts';
import { fatherPower } from '../boss/hell.ts';
import { BREAKER } from '../data/breaker.ts';
import type { BuildingKey } from '../data/buildings.ts';
import { MOUNTAIN_LORD } from '../data/caldera.ts';
import { CAMPS } from '../data/camps.ts';
import { FATHER } from '../data/father.ts';
import { GUARD_IDS, GUARD_RANK, GUARD_STATS } from '../data/hall-posts.ts';
import { CROWN_STAG, statsOf } from '../data/lords.ts';
import { materialAt } from '../data/material.ts';
import { ELITE, ELITE_TINT, NIGHT } from '../data/night.ts';
import { RAM } from '../data/ram.ts';
import { WITCH } from '../data/siege.ts';
import { STAG_CAST, STAG_CASTS } from '../data/thornwood-skills.ts';
import { SPITTER, type ZombieType, ZRANK, ZT, ZTYPE } from '../data/zombies.ts';
import { enthrone } from '../legion/wave.ts';
import { E, EV } from '../sim/events.ts';
import { G, zombieSpd } from '../sim/game-state.ts';
import { sunderLeft } from '../thornwood/marks.ts';
import { CRACKED, crackedArmor } from '../units/guest.ts';
import { waveArmor, waveDmg } from './wave-growth.ts';
import { Z } from './zombies.ts';

/** Makes zombie i tougher: hp × hpMul (full health), drawn × sc; elites are tinted toward red. */
export function zEmpower(i: number, hpMul: number, sc: number, red: boolean): void {
  Z.mhp[i] = Z.hp[i] = Z.mhp[i] * hpMul;
  Z.sc[i] *= sc;
  if (!red) return;
  Z.tint[i * 3] *= ELITE_TINT[0];
  Z.tint[i * 3 + 1] *= ELITE_TINT[1];
  Z.tint[i * 3 + 2] *= ELITE_TINT[2];
}

/** Zombie i's armor: its type's plus its wave growth (wave-growth.ts). */
export function zArmor(i: number): number {
  const armor = statsOf(Z.rank[i])?.armor ?? ((ZT[Z.type[i]] as ZombieType).armor ?? 0) + waveArmor(Z.lvl[i]);
  if (CRACKED.size) return armor - crackedArmor(Z.id[i], G.time);
  if (sunderLeft(i)) return Math.max(0, armor - STAG_CASTS[STAG_CAST.rush].sunder);
  return armor;
}

function giantPower(dmg: number, bld: boolean): number {
  const t = ZT[ZTYPE.fat];
  return dmg / (bld ? t.bdmg : t.dmg);
}
/** The brood mother of the weakest camps, a walker's rank, has yet to grow into her blades. */
const youth = (i: number): number => (Z.host[i] && Z.type[i] === ZTYPE.walker ? CAMPS.young : 1);
/** What its elite kind or its camp's tier multiplies a zombie's hits by. */
function kindPower(i: number): number {
  const e = ELITE[Z.rank[i]];
  if (e) return e.pow;
  const c = Z.camp[i] > 0 ? G.camps[Z.camp[i] - 1] : undefined;
  if (c) return CAMPS.tiers[c.tier].pow * youth(i);
  return Z.rank[i] === ZRANK.father ? fatherPower(i) : 1;
}
/** Hit multiplier of zombie i on soldiers (on buildings with `bld`): its elite kind (rank) or camp tier, night and
 *  wave growth. */
export function zPow(i: number, bld = false): number {
  const lord = statsOf(Z.rank[i]);
  if (lord) return giantPower(lord.dmg, bld);
  const father = Z.rank[i] === ZRANK.father;
  const grow = (father ? 1 : waveDmg(Z.lvl[i], bld)) * hordeRefined(Z.f[i], 'weapon');
  if (!Z.camp[i] && Z.rank[i] === ZRANK.leader) return CAMPS.tiers[2].pow * (G.night ? NIGHT.dmg : 1) * grow;
  const p = kindPower(i);
  return (G.night ? p * NIGHT.dmg : p) * grow;
}

/** Zombies' walking factor this step: night and the weather's. */
export const zWalkK = (): number => (G.night ? NIGHT.spd : 1) * zombieSpd();

/** The multiplier zombie i's panel shows: the boss slams for its plain damage day and night (boss.ts, not zPow). */
export const zShownPow = (i: number, bld = false): number => (Z.type[i] === ZTYPE.boss ? 1 : zPow(i, bld));

/** Hit multiplier of zombie i on a building of this key: a ram hits wood RAM.woodMul times harder (data/ram.ts). */
export function zBldPow(i: number, key?: BuildingKey, lv = 1): number {
  const p = zShownPow(i, true) * mutationBuilding(Z.f[i]);
  return Z.rank[i] === ZRANK.ram && key && materialAt(key, lv) === 'wood' ? p * RAM.woodMul : p;
}

/** Walk speed factors for rams and the hive hero. */
export const ZRANK_SPD = new Float64Array(Object.keys(ZRANK).length).fill(1);
ZRANK_SPD[ZRANK.caldera] = MOUNTAIN_LORD.spd / ZT[ZTYPE.fat].spd;
ZRANK_SPD[ZRANK.stag] = CROWN_STAG.spd / ZT[ZTYPE.fat].spd;
for (const id of GUARD_IDS) ZRANK_SPD[GUARD_RANK[id]] = GUARD_STATS[id].spd / ZT[ZTYPE.fat].spd;
ZRANK_SPD[ZRANK.witch] = WITCH.spd / ZT[ZTYPE.walker].spd;
ZRANK_SPD[ZRANK.spitter] = SPITTER.spd / ZT[ZTYPE.walker].spd;
ZRANK_SPD[ZRANK.breaker] = BREAKER.speed / ZT[ZTYPE.fat].spd;
ZRANK_SPD[ZRANK.father] = FATHER.pace;
ZRANK_SPD[ZRANK.ram] = RAM.spd;

/** Zombie i becomes an elite of kind e (data/night.ts ELITE). */
export function makeElite(i: number, e: number, nest?: number): void {
  if (nest !== undefined && (e === ZRANK.leader || e === ZRANK.champion)) {
    G.siege.brood ??= {};
    G.siege.brood[nest] = Z.id[i];
  }
  if (e === ZRANK.leader) {
    const tier = CAMPS.tiers[2];
    Z.rank[i] = e;
    zEmpower(i, tier.hpMul * tier.leaderHp, tier.leaderSc, true);
    enthrone(i, 'C02');
    return;
  }
  if (e === ZRANK.ram) {
    Z.rank[i] = e;
    zEmpower(i, RAM.hp, RAM.sc, false);
    return;
  }
  const d = ELITE[e];
  if (!d) return;
  Z.rank[i] = e;
  zEmpower(i, d.hp, d.sc, true);
  if (e === ZRANK.champion) enthrone(i, 'C01');
  if (e === ZRANK.champion && nest === undefined) EV.emit(E.champion, Z.x[i], 0, Z.z[i]);
}
