// Garrison: soldiers ordered into a friendly building with `garrison` slots walk there and leave the map; each one
// inside adds range / damage / armor to the building (building-step.ts, buildings.ts bDamage) and shoots its own
// weapon from it. They come out on unload, when the building falls or when it catches fire. Zero allocation per step.
import { rearm } from '@wc3dev/core';
import { garrisonPerch, perchScale } from '../data/garrison-slots.ts';
import { isGiant } from '../data/lords.ts';
import { SHOTS } from '../data/shots.ts';
import { MORTAR } from '../data/siege.ts';
import { GARRISON, RANK_CRIT_MUL, SOLDIER, UDEF, type UnitDef, type UnitKey } from '../data/units.ts';
import { bBurning } from '../fire/building-fire.ts';
import { legionDmg, legionRate, techDmgMul, techRateMul } from '../meta/tech-bonuses.ts';
import { E, EV } from '../sim/events.ts';
import { sight } from '../sim/game-state.ts';
import { why } from '../sim/reason.ts';
import { SR } from '../sim/sim-rng.ts';
import { armyAuraAt } from '../units/army-aura.ts';
import { fireSafe } from '../units/foe-target.ts';
import { PERCH_SOURCE } from '../units/proj-store.ts';
import { fireProj } from '../units/projectiles.ts';
import { releaseAt } from '../units/release.ts';
import { SHOT, SHOT_MIN, SHOT_RANGE, SHOT_X, SHOT_Z, zNearestClear } from '../units/shot-los.ts';
import { rankedDef, rankOf, rankSync } from '../units/soldier-rank.ts';
import { assignPerch } from '../units/troop-hit.ts';
import { inheritedDmg } from '../units/troop-state.ts';
import { uOrder } from '../units/unit-orders.ts';
import { releaseSoldier, SOL, type Soldier, UNIT_KEYS, uSpawn } from '../units/units.ts';
import { nearestFree } from '../world/flow.ts';
import { blockedAt, cellIdx, cellX, cellZ } from '../world/grid.ts';
import { groundY } from '../world/heights.ts';
import { Z } from '../zombies/zombies.ts';
import { BLD, type Building } from './buildings.ts';

/** Room left in b (0 when it can't hold soldiers now: unfinished, fallen or burning). */
const room = (b: Building): number => (b.alive && b.done && !bBurning(b) ? (b.st.garrison ?? 0) - b.garN : 0);

const fits = (s: Soldier): boolean => !s.def.hero && !s.def.guest && !isGiant(s.def.key);
/** Why `list` (live soldiers named by the command) can't garrison b, or ''. Heroes don't garrison. */
export function garrisonCheck(list: readonly Soldier[], b: Building | undefined): string {
  if (!list.some(fits)) return why('noSoldier');
  if (!b?.alive || !b.done || !b.st.garrison) return why('cantGarrison');
  if (bBurning(b)) return why('garrisonBurning');
  return room(b) > 0 ? '' : why('garrisonFull');
}

/** The soldiers of `list` walk to b and enter it once close (garrisonStep). */
export function garrisonApply(list: readonly Soldier[], b: Building): void {
  const go = list.length === 1 && fits(list[0]) ? list : list.filter(fits);
  uOrder(go, 'move', b.x, b.z);
  for (const s of go) s.enter = b.id;
}

export const unloadCheck = (b: Building | undefined, slot?: number): string => {
  if (!b?.alive || b.garN <= 0) return why('garrisonEmpty');
  if (slot !== undefined && (!Number.isInteger(slot) || slot < 0 || slot >= b.garN)) return why('garrisonEmpty');
  return '';
};

/** Spawns the soldier held in garrison slot `i` at `(x, zz)` (or the nearest free cell if blocked). */
function spawnSlot(b: Building, i: number, x: number, zz: number): void {
  let sx = x;
  let sz = zz;
  if (blockedAt(sx, sz)) {
    const f = nearestFree(cellIdx(sx, sz));
    if (f >= 0) {
      sx = cellX(f);
      sz = cellZ(f);
    }
  }
  const s = uSpawn(UNIT_KEYS[b.garU[i] as number] as UnitKey, sx, sz, b.f);
  s.hp = b.garHp[i] as number;
  s.kills = b.garKills[i] as number;
  s.battle = b.garCrew?.[i]?.battle ?? null;
  rankSync(s);
  if (s.def.boost || s.battle) s.cd = Math.max(0, b.garCd[i] as number);
}

/** Releases one garrisoned slot (when `slot` is set) or everyone inside b in a row in front of it (+z). */
export function garrisonRelease(b: Building, slot?: number): void {
  const z = b.z + b.def.w / 2 + GARRISON.out;
  if (b.garN) EV.emit(E.garrison, b.x, 0, b.z, 0, b.id);
  if (slot !== undefined) {
    spawnSlot(b, slot, b.x, z);
    b.garCrew?.splice(slot, 1);
    for (let i = slot + 1; i < b.garN; i++) {
      b.garU[i - 1] = b.garU[i] as number;
      b.garHp[i - 1] = b.garHp[i] as number;
      b.garKills[i - 1] = b.garKills[i] as number;
      b.garCd[i - 1] = b.garCd[i] as number;
    }
    b.garN--;
    return;
  }
  const n = b.garN;
  for (let i = 0; i < n; i++) spawnSlot(b, i, b.x + (i - (n - 1) / 2) * GARRISON.spread, z);
  if (b.garCrew) b.garCrew.length = 0;
  b.garN = 0;
}

/** s steps into b: off the map, its kind / hp / kills kept in b's next slot. */
function enter(s: Soldier, b: Building): void {
  const i = b.garN++;
  EV.emit(E.garrison, b.x, 0, b.z, 1, b.id);
  b.garU[i] = UNIT_KEYS.indexOf(s.def.key);
  b.garHp[i] = s.hp;
  b.garKills[i] = s.kills;
  b.garCd[i] = s.def.boost || s.battle ? Math.max(0, s.cd) : 0;
  if (s.battle) s.battle.stacks = s.battle.until = s.battle.next = 0;
  b.garCrew ??= [];
  b.garCrew[i] = { id: s.id, battle: s.battle };
  s.battle = null;
  releaseSoldier(s);
  s.dying = false;
  s.path = null;
  s.enter = -1;
}

/** Soldiers walking in enter once in reach; fallen or burning buildings let theirs out; everyone inside shoots. */
export function garrisonStep(dt: number): void {
  for (let k = 0; k < SOL.length; k++) {
    const s = SOL[k] as Soldier;
    if (!s.alive || s.enter < 0) continue;
    const b = BLD[s.enter] as Building;
    if (room(b) <= 0) s.enter = -1;
    else if (Math.max(Math.abs(s.x - b.x), Math.abs(s.z - b.z)) - b.def.w / 2 <= GARRISON.reach) enter(s, b);
  }
  for (let k = 0; k < BLD.length; k++) {
    const b = BLD[k] as Building;
    if (!b.garN) continue;
    if (!b.alive || bBurning(b)) garrisonRelease(b);
    else garrisonFire(b, dt);
  }
}

const perchSniper = { ...SOLDIER.sniperShot, noise: SHOTS.arrow.noise };
/** Each soldier inside b fires its own weapon (+ shotRange m) at the nearest zombie, from its perch. */
function garrisonFire(b: Building, dt: number): void {
  const sh = sight(b.f);
  for (let i = 0; i < b.garN; i++) {
    const cd = (b.garCd[i] as number) - dt;
    b.garCd[i] = cd;
    if (cd > 0) continue;
    const base = UDEF[UNIT_KEYS[b.garU[i] as number] as UnitKey];
    const d = rankedDef(base, rankOf(b.garKills[i] as number), b.f);
    SHOT[SHOT_X] = b.x;
    SHOT[SHOT_Z] = b.z;
    SHOT[SHOT_RANGE] = (base.range + GARRISON.shotRange) * sh;
    SHOT[SHOT_MIN] = d.key === 'mortar' ? MORTAR.min : 0;
    const zi = zNearestClear(-1, b.id, b.f);
    if (zi < 0 || (d.key === 'mortar' && b.ai && !fireSafe(b.f, Z.x[zi], Z.z[zi]))) {
      b.garCd[i] = SHOTS.idleScan;
      continue;
    }
    b.garCd[i] = rearm(cd, d.rate * legionRate() * techRateMul() * armyAuraAt(d, b.f, b.x, b.z), dt);
    firePerch(b, i, zi, d, base.sc);
  }
}

function firePerch(b: Building, i: number, zi: number, d: UnitDef, scale: number): void {
  const p = garrisonPerch(b.def.key, i, b.lv);
  const x = b.x + p.x;
  const z = b.z + p.z;
  const start = releaseAt(
    d.key,
    x,
    groundY(b.x, b.z) + p.y,
    z,
    Math.atan2(Z.x[zi] - x, Z.z[zi] - z),
    scale * perchScale(b.def.key),
  );
  const boost = d.boost;
  const crit = !!boost?.crit && SR.units() < boost.crit;
  const state = b.garCrew?.[i]?.battle;
  const bonus = inheritedDmg(state);
  const row = fireProj(
    start.x,
    start.y,
    start.z,
    zi,
    d.dmg * legionDmg() * techDmgMul() * bonus * (crit ? (d.critMul ?? RANK_CRIT_MUL) : 1),
    d.atkType,
    perchShot(d.key),
    d.key === 'sniper' || d.key === 'firebearer' ? PERCH_SOURCE[d.key] : PERCH_SOURCE.arrow,
    crit,
    b.f,
  );
  if (boost?.rules || boost?.leech) assignPerch(row, b, i);
}

function perchShot(key: UnitKey) {
  return key === 'mortar'
    ? MORTAR.shot
    : key === 'sniper'
      ? perchSniper
      : key === 'ranger'
        ? SOLDIER.rangerShot
        : SHOTS.arrow;
}
