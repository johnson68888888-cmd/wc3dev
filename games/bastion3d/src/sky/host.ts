// The forge's machines in a match. Each lives in a body of the game's own: a wild guard in a row of the horde's table,
// which its camp wakes, leashes and walks home like any other. The body walks, picks its foe and counts its wounds;
// the machine follows it, strikes by its own clips, and moves the body while a move carries it.
import type { Building } from '../buildings/buildings.ts';
import { guardOf } from '../data/hall-posts.ts';
import { isForm } from '../data/sky-boss.ts';
import { isUnit, UNIT, type UnitId, unitClip } from '../data/sky-units.ts';
import { SKY_RANK } from '../data/sky-wild.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { houseKey, housesNear } from '../units/foes.ts';
import type { Soldier } from '../units/units.ts';
import { losFree } from '../world/flow.ts';
import { scaleOf } from '../zombies/hall-camp.ts';
import { Z, ZSTATE, zRowOf } from '../zombies/zombies.ts';
import { Emperor } from './emperor.ts';
import { Fighter } from './fighter.ts';
import { recordEmperor } from './legacy.ts';
import { FIGHTERS } from './roster.ts';
import { isStill } from './striker.ts';

/** Seconds the fallen stay before they sink, and are forgotten. */
const REMAINS = 4;
/** Seconds after a wound in which a guard with nobody before it turns on the building that shoots. */
const VENGEFUL = 5;
/** The crowd asks once a step of the simulation (s). */
const STEP = 0.05;

/** The machine whose body is row `i` of the horde's table. */
export const machineIn = (i: number): Fighter | undefined => {
  const key = Z.id[i];
  for (let k = 0; k < FIGHTERS.length; k++) if (FIGHTERS[k].key === key) return FIGHTERS[k];
  return undefined;
};
export function man(id: UnitId, x: number, z: number, yaw: number, f: number, key: number): Fighter {
  const m = isForm(id) ? new Emperor(id, x, z, yaw, f) : new Fighter(id, x, z, yaw, f);
  m.key = key;
  FIGHTERS.push(m);
  return m;
}
/** Zombie row `i`, already ranked and placed, becomes one of the forge's guards, asleep. */
export function garrison(i: number): void {
  const id = guardOf(Z.rank[i]);
  if (id && isUnit(id)) man(id, Z.x[i], Z.z[i], Z.yaw[i], Z.f[i], Z.id[i]).calmDown();
}

function pull(m: Fighter, i: number): void {
  [m.px, m.pz, m.pyaw] = [m.x, m.z, m.yaw];
  [m.x, m.z, m.yaw] = [Z.x[i], Z.z[i], Z.yaw[i]];
  m.hp = Z.hp[i];
  m.whole = Z.mhp[i];
  m.f = Z.f[i];
}
function push(m: Fighter, i: number): void {
  [Z.x[i], Z.z[i], Z.yaw[i]] = [m.x, m.z, m.yaw];
  Z.vx[i] = Z.vz[i] = 0;
  Z.mode[i] = ANIM.idle;
}
/** The body takes the shape of the form he is in now, whole. */
function reshape(m: Fighter, i: number): void {
  const rank = SKY_RANK[m.id];
  if (Z.rank[i] === rank) return;
  Z.rank[i] = rank;
  Z.hp[i] = Z.mhp[i] = UNIT[m.id].hp;
  Z.sc[i] = scaleOf(m.id);
}
/** Whoever lived for it is gone: it falls where it stood. */
export function fall(m: Fighter, dt: number): void {
  if (!m.down) {
    m.hp = 0;
    m.begin('Death');
    // a hired one's end is nobody's legend
    if (m.id === 'J3' && m.key > 0) recordEmperor(m.x, m.z);
  }
  m.step(dt);
}
/** Shot at with nobody in sight, it answers the nearest building its blows reach. */
function avenge(m: Fighter, i: number, dt: number, now: number): void {
  if (Z.tgt[i] >= 0 || now - Z.hitT[i] > VENGEFUL) return;
  const { cast, reach, body } = m.def;
  const near = housesNear(m.f, m.x, m.z, Math.max(cast, reach) + body).sort(
    (a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z) || b.key - a.key,
  );
  if (near.length) m.meet(near[0].key, dt);
}
/** Home and asleep: nothing of the last fight is left. */
function rest(m: Fighter, i: number, dt: number): void {
  if (m instanceof Emperor ? !m.asleep : m.mark) m.calmDown();
  reshape(m, i);
  m.live(dt);
}
export function guardStep(m: Fighter, dt: number, now: number): void {
  const i = zRowOf(m.key, -1);
  if (i < 0 || Z.state[i] === ZSTATE.dying) {
    fall(m, dt);
    return;
  }
  pull(m, i);
  if (Z.state[i] === ZSTATE.dormant) {
    rest(m, i, dt);
    return;
  }
  if (m instanceof Emperor && m.asleep) m.rouse();
  // his change throws everyone far off: he must not lie down again in the middle of it
  if (m instanceof Emperor && m.sealed) Z.hitT[i] = now;
  fight(m, i, dt, now);
}
function fight(m: Fighter, i: number, dt: number, now: number): void {
  const dazed = Z.stun[i] > 0 && !(m instanceof Emperor && m.sealed);
  if (dazed && !isStill(m.clip)) m.begin('Idle');
  const busy = !isStill(m.clip);
  m.live(dt);
  if (!dazed && !busy && !m.tend()) avenge(m, i, dt, now);
  reshape(m, i);
  if (busy || !isStill(m.clip)) push(m, i);
}
/** The dead are forgotten once they have sunk. */
export const buried = (m: Fighter): boolean => !!m.key && m.down && m.t > unitClip(m.id, 'Death').seconds + REMAINS;

/** Row `i` has a living soldier before it: true while the machine sees to him. */
export function guardStrike(i: number, s: Soldier): boolean {
  const m = machineIn(i);
  if (!m) return false;
  if (!isStill(m.clip)) return true;
  if (!losFree(Z.x[i], Z.z[i], s.x, s.z, Z.f[i])) return false;
  return confront(m, i, -s.id);
}
/** Turns it to foe `key` or starts a blow; false: out of reach. */
function confront(m: Fighter, i: number, key: number): boolean {
  [m.x, m.z, m.yaw] = [Z.x[i], Z.z[i], Z.yaw[i]];
  if (!m.meet(key, STEP)) return false;
  push(m, i);
  return true;
}
/** Row `i` stands before a building in its way. */
export function guardRaze(i: number, b: Building): boolean {
  const m = machineIn(i);
  return !!m && (!isStill(m.clip) || confront(m, i, houseKey(b)));
}
/** What a wound of `dmg` to row `i` leaves for its life; the machine feels it. */
export function guardBear(i: number, dmg: number): number {
  const m = machineIn(i);
  if (!m) return dmg;
  m.hp = Z.hp[i];
  const left = m.guard(dmg);
  m.feel(left);
  return left;
}
