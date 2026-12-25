// Zombie damage: single shots (evasion, armor, crits), area hits with knockback, and the kill (xp, loot, rewards).
// No three / DOM.

import { mutationTake } from '../ai/horde-economy.ts';
import { bossDied } from '../boss/boss-state.ts';
import { fatherEnraged, inHell, recordFall } from '../boss/hell.ts';
import { casualty, warded } from '../buildings/outposts.ts';
import { type ArmorType, type AtkType, dmgMul } from '../data/damage.ts';
import { HELL_FATHER } from '../data/father.ts';
import { guardRow } from '../data/hall-posts.ts';
import { throwShare, zombieHeft } from '../data/heft.ts';
import { RANK_LOOT, ZOMBIE_LOOT } from '../data/loot.ts';
import { lordOf } from '../data/lords.ts';
import { SHOTS } from '../data/shots.ts';
import { OUTPOST } from '../data/siege.ts';
import { armorShare } from '../data/units.ts';
import { ZOMBIE, type ZombieType, ZRANK, ZT, ZTYPE } from '../data/zombies.ts';
import { lootRoll } from '../gear/loot.ts';
import { hostFell, hostHide } from '../legion/cries.ts';
import { eliteDied, guardDied, killExtras } from '../meta/rewards.ts';
import { runDealt, runKill } from '../meta/run-stats.ts';
import { altarBoon } from '../scenario/altar.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { E, EV, hitId } from '../sim/events.ts';
import { CAN_HIT, hitRow } from '../sim/faction.ts';
import { G, heroXp } from '../sim/game-state.ts';
import { SR } from '../sim/sim-rng.ts';
import { GUEST } from '../units/guest.ts';
import { blockedCell, HALF } from '../world/grid.ts';
import { queueBurst } from './bloat-state.ts';
import { provokeChief } from './countermarch.ts';
import { zStatusAdd } from './status.ts';
import { knockShove, SHOVE } from './zombie-knock.ts';
import { zArmor } from './zombie-power.ts';
import { MAX_RAD, Z, ZSTATE, type ZType, zEach, zWake } from './zombies.ts';

/** Share of a hit zombie i takes through its armor (a piercing shot ignores PIERCE_IGNORE points). */
const zTake = (i: number, pierce: boolean): number =>
  armorShare(pierce ? Math.max(0, zArmor(i) - PIERCE_IGNORE) : zArmor(i));
const PIERCE_IGNORE = 5;
/** Whose blow is falling, by faction, while somebody's is (-1: the player's side or nobody's); and the share of the
 *  last wound that a calamity's hide let through. */
export const BLAME = { f: -1, share: 1 };
const Z_EVADE = ZT.map((t: ZombieType) => t.evade ?? 0);
/** A single-target shot at zombie i misses by its evasion odds (the zombies stream); a miss shows as 闪避. */
export function zDodges(i: number): boolean {
  const ev = Z_EVADE[Z.type[i]];
  if (ev <= 0 || SR.zombies() >= ev) return false;
  EV.emit(E.evaded, Z.x[i], ZT[Z.type[i]].hitY * Z.sc[i], Z.z[i]);
  return true;
}
function hideOf(type: number, rank: number): ArmorType {
  if (rank === ZRANK.spitter || rank === ZRANK.witch) return 'light';
  return guardRow(rank)?.armorType ?? ZT[type].armorType;
}
/** Damages zombie i by an atk hit × its armor-type multiplier, cut by armor unless `spell`. Returns if it died. */
export function zDamage(
  i: number,
  raw: number,
  atk: AtkType,
  crit = false,
  spell = false,
  fire = false,
  side = false,
  pierce = false,
  tower = false,
): boolean {
  if (i < 0 || i >= Z.n || Z.state[i] === ZSTATE.dying) return false;
  const type = Z.type[i];
  const dmg =
    raw *
    (warded(Z.f[i], Z.x[i], Z.z[i]) ? OUTPOST.ward : 1) *
    dmgMul(atk, hideOf(type, Z.rank[i])) *
    (spell ? 1 : zTake(i, pierce)) *
    mutationTake(Z.f[i], atk, fire) *
    (atk === 'magic' ? altarBoon(BLAME.f) : 1);
  return applyWound(i, dmg, crit, fire, side, tower);
}

/** Direct loss (fire aura) still wakes, credits and kills through the normal combat pipeline. */
export function applyWound(i: number, raw: number, crit = false, fire = false, side = false, tower = false): boolean {
  const type = Z.type[i];
  const before = Z.hp[i];
  BLAME.share = 1;
  const dmg = guardRow(Z.rank[i]) ? GUEST.rules.bear(i, raw) : raw * hostHide(i);
  Z.hp[i] -= dmg;
  runDealt(dmg);
  Z.hitT[i] = G.time;
  if (Z.camp[i] && dmg > 0) provokeChief(i);
  if (Z.state[i] === ZSTATE.dormant) zWake(i);
  EV.emit(crit ? E.zombieCrit : E.zombieHit, Z.x[i], ZT[type].hitY * Z.sc[i], Z.z[i], dmg, hitId(Z.id[i], type, side));
  if (Z.hp[i] > 0) {
    if (Z.rank[i] === ZRANK.father && before > Z.mhp[i] * HELL_FATHER.furyAt && fatherEnraged(i))
      EV.emit(E.fatherFury, Z.x[i], 0, Z.z[i]);
    return false;
  }
  zKill(i, fire, tower);
  return Z.state[i] === ZSTATE.dying;
}

const KNOCK_STEP = 0.5;
const area = { slow: 0, r: 0, dmg: 0, k: 0, x: 0, z: 0, atk: 'normal' as AtkType, row: -1, fire: false, tower: false };
function areaVisit(i: number, d2: number): void {
  if (Z.state[i] === ZSTATE.dying || (area.row >= 0 && CAN_HIT[area.row + Z.f[i]] === 0)) return;
  if (Math.sqrt(d2) - ZT[Z.type[i]].rad > area.r) return;
  zDamage(i, area.dmg, area.atk, false, false, area.fire, false, false, area.tower);
  area.k++;
  if (area.slow) {
    if (Z.state[i] !== ZSTATE.dying) zStatusAdd(i, 'slow', SHOTS.frostTime, area.slow);
    return;
  }
  if (Z.state[i] === ZSTATE.dying || lordOf(Z.rank[i])) return;
  const len = knockShove(Z.x[i] - area.x, Z.z[i] - area.z, area.r, ZT[Z.type[i]].rad);
  if (!len) return;
  shoveZombie(i, SHOVE.x, SHOVE.z, len);
}

/** Throws zombie i by (dx, dz), `len` m long; a heavy body goes less far. */
export function shoveZombie(i: number, dx: number, dz: number, len: number): void {
  if (guardRow(Z.rank[i]) && GUEST.rules.rooted(i)) return;
  const share = throwShare(zombieHeft(Z.type[i], Z.rank[i], Z.host[i]));
  // Walk the shove in <= KNOCK_STEP increments so a one-cell wall between start and end stops it.
  const steps = Math.ceil((len * share) / KNOCK_STEP);
  const sx = (dx * share) / steps;
  const sz = (dz * share) / steps;
  let x = Z.x[i];
  let z = Z.z[i];
  for (let s = 0; s < steps; s++) {
    if (blockedCell(Math.floor(x + sx + HALF), Math.floor(z + sz + HALF))) break;
    x += sx;
    z += sz;
  }
  Z.x[i] = x;
  Z.z[i] = z;
}
/** Damages every living zombie whose body is within r of (x, z) by an atk hit (only those faction f may attack; -1:
 *  all); returns how many were hit. */
export function zDamageArea(
  x: number,
  z: number,
  r: number,
  dmg: number,
  atk: AtkType,
  f = -1,
  fire = false,
  slow = 0,
  tower = false,
): number {
  area.slow = slow;
  area.tower = tower;
  area.fire = fire;
  area.row = f < 0 ? -1 : hitRow(f);
  area.x = x;
  area.z = z;
  area.r = r;
  area.dmg = dmg;
  area.atk = atk;
  area.k = 0;
  BLAME.f = f;
  zEach(x, z, r + MAX_RAD, areaVisit);
  BLAME.f = -1;
  return area.k;
}
export function zKill(i: number, fire = false, tower = false): void {
  if (GUEST.rules.spared(i)) {
    Z.hp[i] = 1;
    return;
  }
  EV.emit(E.zombieDie, Z.x[i], 0, Z.z[i], 0, Z.type[i]);
  if (Z.host[i]) hostFell(i);
  if (Z.host[i]) delete G.cohorts[Z.id[i]];
  Z.state[i] = ZSTATE.dying;
  Z.mode[i] = ANIM.die;
  Z.mt[i] = Z.hp[i] = 0;
  if (
    Z.type[i] !== ZTYPE.boss &&
    ((G.doctrines.oil && (fire || tower || Z.burn[i] > 0)) || casualty(Z.x[i], Z.z[i], fire || Z.burn[i] > 0))
  )
    Z.mt[i] = ZOMBIE.corpseT + 1;
  runKill();
  settleKill(i);
}

function settleKill(i: number): void {
  const camp = Z.camp[i];
  const rank = Z.rank[i];
  if (guardRow(rank) && GUEST.rules.fell(i)) return;
  if (fromNest(i, rank)) {
    eliteDied(ZRANK.champion, Z.x[i], Z.z[i]);
    return;
  }
  const baseHp = ZT[Z.type[i]].hp;
  const xpHp = Z.type[i] === ZTYPE.boss ? baseHp : camp || rank ? Math.min(Z.mhp[i], baseHp * 4) : baseHp;
  const repeat = camp && G.camps[camp - 1]?.refilledAt;
  if (!repeat) heroXp(Z.x[i], Z.z[i], xpHp);
  if (camp) guardDied(camp - 1);
  if (rank) eliteDied(rank, Z.x[i], Z.z[i]);
  recordFall(rank === ZRANK.father, Z.type[i] === ZTYPE.boss);
  if (Z.type[i] === ZTYPE.boss) bossDied(Z.x[i], Z.z[i]);
  if (rank === ZRANK.breaker) queueBurst(Z.x[i], Z.z[i], false, Z.f[i], true);
  if (rank === ZRANK.bloat) queueBurst(Z.x[i], Z.z[i], Z.burn[i] > 0, Z.f[i]);
  killExtras(Z.x[i], Z.z[i]);
  if (!repeat) dropSpoils(i, rank, !!camp);
}

function dropSpoils(i: number, rank: number, camp: boolean): void {
  const final = rank === ZRANK.father && inHell();
  if (final) EV.emit(E.fatherFall, Z.x[i], 0, Z.z[i]);
  lootRoll(final ? 'king' : (RANK_LOOT[rank] ?? (camp ? 'camp' : ZOMBIE_LOOT[Z.type[i] as ZType])), Z.x[i], Z.z[i]);
}

function fromNest(i: number, rank: number): boolean {
  if (rank !== ZRANK.champion && rank !== ZRANK.leader) return false;
  const brood = G.siege.brood;
  if (brood) for (const nest in brood) if (brood[nest] === Z.id[i]) return true;
  return false;
}
