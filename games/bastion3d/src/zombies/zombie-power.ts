// Elites and camp guards made tougher than their type: more hp, bigger, tinted red, harder hits (at night too); a
// wave's hp factor and the elite ranks.

import { mutationBuilding } from '../ai/horde-economy.ts';
import { fatherPower, inHell } from '../boss/hell.ts';
import { BREAKER } from '../data/breaker.ts';
import type { BuildingKey } from '../data/buildings.ts';
import { CAMPS } from '../data/camps.ts';
import { FATHER } from '../data/father.ts';
import { WAVE_DEF } from '../data/game.ts';
import { materialAt } from '../data/material.ts';
import { ELITE, ELITE_TINT, NIGHT } from '../data/night.ts';
import { RAM } from '../data/ram.ts';
import { WITCH } from '../data/siege.ts';
import { SPITTER, ZRANK, ZT, ZTYPE } from '../data/zombies.ts';
import { E, EV } from '../sim/events.ts';
import { G, zombieSpd } from '../sim/game-state.ts';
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

/** Hit multiplier of zombie i: its elite kind (rank) or camp tier, then night. */
export function zPow(i: number): number {
  if (!Z.camp[i] && Z.rank[i] === ZRANK.leader) return CAMPS.tiers[2].pow * (G.night ? NIGHT.dmg : 1);
  const e = ELITE[Z.rank[i]];
  const c = Z.camp[i] > 0 ? G.camps[Z.camp[i] - 1] : undefined;
  const p = e ? e.pow : c ? CAMPS.tiers[c.tier].pow : Z.rank[i] === ZRANK.father ? fatherPower(i) : 1;
  return G.night ? p * NIGHT.dmg : p;
}

/** Zombies' walking factor this step: night and the weather's. */
export const zWalkK = (): number => (G.night ? NIGHT.spd : 1) * zombieSpd();

/** The multiplier zombie i's panel shows: the boss slams for its plain damage day and night (boss.ts, not zPow). */
export const zShownPow = (i: number): number => (Z.type[i] === ZTYPE.boss ? 1 : zPow(i));

/** Hit multiplier of zombie i on a building of this key: a ram hits wood RAM.woodMul times harder (data/ram.ts). */
export function zBldPow(i: number, key?: BuildingKey, lv = 1): number {
  const p = zShownPow(i) * mutationBuilding(Z.f[i]);
  return Z.rank[i] === ZRANK.ram && key && materialAt(key, lv) === 'wood' ? p * RAM.woodMul : p;
}

/** Walk speed factors for rams and the hive hero. */
export const ZRANK_SPD = Float64Array.from(Object.values(ZRANK), (r) =>
  r === ZRANK.witch
    ? WITCH.spd / ZT[ZTYPE.walker].spd
    : r === ZRANK.spitter
      ? SPITTER.spd / ZT[ZTYPE.walker].spd
      : r === ZRANK.breaker
        ? BREAKER.speed / ZT[ZTYPE.fat].spd
        : r === ZRANK.father
          ? FATHER.pace
          : r === ZRANK.ram
            ? RAM.spd
            : 1,
);

/** Hp factor of wave k's zombies. */
export function waveHp(k: number): number {
  const gain = inHell() ? WAVE_DEF.hellHpPerWave : WAVE_DEF.hpPerWave;
  return 1 + gain * (k - 1);
}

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
  if (e === ZRANK.champion && nest === undefined) EV.emit(E.champion, Z.x[i], 0, Z.z[i]);
}
