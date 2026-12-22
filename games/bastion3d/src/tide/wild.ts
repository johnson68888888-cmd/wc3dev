// The court's guards on a map. Each is a row of the horde's table like any camp guard: the camp wakes it, leashes it,
// walks it and counts its wounds. In reach of its foe the row hands over to the court member that shadows it, which
// strikes and casts exactly as a hired one does.
import { hypot, lerpAngle } from '@wc3dev/core';
import { COURT_STATS, courtOf } from '../data/court-wild.ts';
import { beyond } from '../data/girth.ts';
import { COURT, courtDef } from '../data/tide.ts';
import { ringOf } from '../heroes/shield-ring.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { noAilments } from '../units/ailments.ts';
import type { Soldier } from '../units/units.ts';
import { losFree } from '../world/flow.ts';
import { Z, ZSTATE, zRowOf } from '../zombies/zombies.ts';
import { join, type Member, TIDES } from './court.ts';

/** Breath between two skills of a guard, s, and how fast it turns to its foe, per s. */
const REST = 0.9;
const TURN = 6;

/** A soldier's body for the court's rules to read; the army never sees it. */
export function shell(id: Member['id'], row: number, x: number, z: number): Soldier {
  const def = courtDef(id);
  const body = {
    ...noAilments(),
    ...{ id: row, slot: -1, f: 0, def, x, z, px: x, pz: z, yaw: 0, pyaw: 0, hp: def.hp, alive: true, kills: 0 },
    ...{ cd: 0, mode: ANIM.idle, vx: 0, vz: 0, path: null },
  };
  return body as unknown as Soldier;
}
/** Zombie row i, already ranked and placed, becomes one of the court. */
export function enrol(i: number): void {
  const id = courtOf(Z.rank[i]);
  if (!id) return;
  const m = join(shell(id, Z.id[i], Z.x[i], Z.z[i]), id, Z.id[i]);
  m.wild = true;
}
export const wildOf = (i: number): Member | undefined => TIDES.members.find((m) => m.wild && m.proxy === Z.id[i]);

function pull(m: Member, i: number): void {
  const { s } = m;
  s.px = s.x;
  s.pz = s.z;
  s.pyaw = s.yaw;
  s.x = Z.x[i];
  s.z = Z.z[i];
  s.yaw = Z.yaw[i];
  s.hp = Z.hp[i];
  s.f = Z.f[i] as Soldier['f'];
  s.mode = Z.mode[i];
}
function push(m: Member, i: number): void {
  Z.x[i] = m.s.x;
  Z.z[i] = m.s.z;
  Z.yaw[i] = m.s.yaw;
  Z.vx[i] = Z.vz[i] = 0;
  Z.mode[i] = ANIM.idle;
}
interface Acts {
  clocks(m: Member, dt: number): void;
  run(m: Member, dt: number): void;
  breakOff(m: Member): void;
  healer(m: Member): boolean;
  tryCast(m: Member, key: number, x: number, z: number): boolean;
  begin(m: Member, move: 'blow', mark: number, x: number, z: number): void;
}
function asleep(m: Member): void {
  m.wait = {};
  m.veil = 0;
  m.move = '';
}
export function wildStep(m: Member, dt: number, act: Acts): void {
  const i = zRowOf(m.proxy, -1);
  if (i < 0 || Z.state[i] === ZSTATE.dying) {
    m.s.alive = false;
    return;
  }
  pull(m, i);
  if (Z.state[i] === ZSTATE.dormant) {
    m.hp = m.s.hp;
    asleep(m);
    return;
  }
  act.clocks(m, dt);
  m.s.cd = Math.max(0, m.s.cd - dt);
  if (Z.stun[i] > 0) {
    if (m.move) act.breakOff(m);
    return;
  }
  if (m.move) {
    act.run(m, dt);
    if (!m.move) m.s.cd = Math.max(m.s.cd, REST);
  } else if (!act.healer(m)) return;
  push(m, i);
}
/** Row i has a living foe: true while the court sees to it, false to walk on. */
export function wildStrike(i: number, tg: Soldier, act: Acts): boolean {
  const m = wildOf(i);
  if (!m) return false;
  if (m.move) return true;
  const { s } = m;
  const [dx, dz] = [tg.x - Z.x[i], tg.z - Z.z[i]];
  const d = hypot(dx, dz);
  const extra = beyond(tg.def) + ringOf(tg);
  if (d > longest(m) + extra || !losFree(Z.x[i], Z.z[i], tg.x, tg.z, Z.f[i])) return false;
  const near = d <= COURT_STATS[m.id].range + extra;
  if (s.cd > 0) {
    if (near) Z.yaw[i] = lerpAngle(Z.yaw[i], Math.atan2(dx, dz), TURN * 0.05);
    return near;
  }
  s.x = Z.x[i];
  s.z = Z.z[i];
  s.yaw = Z.yaw[i];
  if (!act.tryCast(m, -tg.id, tg.x, tg.z)) {
    if (!near) return false;
    s.cd = s.def.rate;
    act.begin(m, 'blow', -tg.id, tg.x, tg.z);
  }
  push(m, i);
  return true;
}
const longest = (m: Member): number =>
  Math.max(COURT_STATS[m.id].range, ...Object.values(COURT[m.id].skills).map((d) => d.range));
