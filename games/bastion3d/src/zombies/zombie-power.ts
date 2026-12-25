// Elites and camp guards made tougher than their type: more hp, bigger, tinted red, harder hits (at night too); a
// wave's hp factor and the elite ranks.

import { hordeRefined, mutationBuilding } from '../ai/horde-economy.ts';
import { fatherPower } from '../boss/hell.ts';
import type { BuildingKey } from '../data/buildings.ts';
import { CAMPS } from '../data/camps.ts';
import { broodRow, foeRow } from '../data/foes.ts';
import { statsOf } from '../data/lords.ts';
import { materialAt } from '../data/material.ts';

import { ELITE, ELITE_TINT, NIGHT } from '../data/night.ts';
import { RAM } from '../data/ram.ts';
import { STAG_CAST, STAG_CASTS } from '../data/thornwood-skills.ts';
import { type ZombieType, ZRANK, ZT, ZTYPE } from '../data/zombies.ts';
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

/** The row of zombie i in the table of numbers (data/foes.ts). */
export function foeOf(i: number): ZombieType {
  const camp = Z.rank[i] === ZRANK.leader && Z.camp[i] > 0 ? G.camps[Z.camp[i] - 1] : undefined;
  return camp ? broodRow(camp.tier) : foeRow(Z.type[i], Z.rank[i], Z.host[i]);
}
/** Gives zombie i, just spawned as one of the crowd, the health `hp` of its own row with all that its wave, the
 *  difficulty and the rules of the match have added. */
export function zOutfit(i: number, hp: number, sc: number, red: boolean): void {
  zEmpower(i, hp / ZT[Z.type[i]].hp, sc, red);
}

/** Zombie i's armor: its own plus its wave growth (wave-growth.ts). */
export function zArmor(i: number): number {
  const own = foeOf(i).armor;
  // the halls and the lords of the field stand outside the waves
  const armor = statsOf(Z.rank[i]) ? own : own + waveArmor(Z.lvl[i]);
  if (CRACKED.size) return armor - crackedArmor(Z.id[i], G.time);
  if (sunderLeft(i)) return Math.max(0, armor - STAG_CASTS[STAG_CAST.rush].sunder);
  return armor;
}

/** What its camp's tier, or the father's last stand, multiplies a fighter's hits by. */
function kindPower(i: number): number {
  const lead = Z.rank[i] === ZRANK.leader;
  const c = Z.camp[i] > 0 ? G.camps[Z.camp[i] - 1] : undefined;
  // a leader the nests raised is of the third tier
  if (lead && !c) return CAMPS.tiers[2].leaderPow;
  if (c) return lead ? CAMPS.tiers[c.tier].leaderPow : CAMPS.tiers[c.tier].pow;
  return Z.rank[i] === ZRANK.father ? fatherPower(i) : 1;
}
/** Hit multiplier of zombie i on soldiers (on buildings with `bld`): its elite kind (rank) or camp tier, night and
 *  wave growth. */
export function zPow(i: number, bld = false): number {
  if (statsOf(Z.rank[i])) return 1;
  const father = Z.rank[i] === ZRANK.father;
  const grow = (father ? 1 : waveDmg(Z.lvl[i], bld)) * hordeRefined(Z.f[i], 'weapon');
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

/** Zombie i becomes an elite of kind e (data/night.ts ELITE). */
export function makeElite(i: number, e: number, nest?: number): void {
  if (nest !== undefined && (e === ZRANK.leader || e === ZRANK.champion)) {
    G.siege.brood ??= {};
    G.siege.brood[nest] = Z.id[i];
  }
  Z.rank[i] = e;
  if (e === ZRANK.leader) lead(i);
  else if (e === ZRANK.champion) enthrone(i, 'C01');
  const { hp } = foeOf(i);
  if (e === ZRANK.ram) zOutfit(i, hp, RAM.sc, false);
  else if (e === ZRANK.elite) zOutfit(i, hp, ELITE[1].sc, true);
  else if (e === ZRANK.champion) zOutfit(i, hp, 1, true);
  if (e === ZRANK.champion && nest === undefined) EV.emit(E.champion, Z.x[i], 0, Z.z[i]);
}
/** The brood mother: the head of the camp it was posted to, or of a nest's brood. */
export function lead(i: number): void {
  Z.rank[i] = ZRANK.leader;
  enthrone(i, 'C02');
  zOutfit(i, foeOf(i).hp, 1, true);
}
