// The empress as an enemy of everyone: a soldier of the neutral faction whose wounds arrive through a zombie row,
// because the army only ever aims at the horde's table. She swims and picks her targets here.
import { hypot, lerpAngle } from '@wc3dev/core';
import { COURT_KEY } from '../data/court-wild.ts';
import { COURT } from '../data/tide.ts';
import { ZRANK, ZTYPE } from '../data/zombies.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { NEUTRAL_F } from '../sim/faction.ts';
import { nearestBody } from '../units/foes.ts';
import { pushApart } from '../units/soldier-spacing.ts';
import { uDamage, uSpawn } from '../units/units.ts';
import { Z, zRemove, zRowOf, zSpawn } from '../zombies/zombies.ts';
import { join, type Member, TIDES } from './court.ts';
import { begin, memberStep, RIVAL, tryCast } from './step.ts';

/** The row never dies of its wounds: they are taken off her instead. */
const HULL = 1e7;
const SIGHT = 45;

export function spawnRival(x: number, z: number): Member {
  const s = uSpawn(COURT_KEY.QE, x, z, NEUTRAL_F);
  const i = zSpawn(ZTYPE.fat, x, z);
  Z.rank[i] = ZRANK.stag;
  Z.f[i] = NEUTRAL_F;
  Z.hp[i] = Z.mhp[i] = HULL;
  return join(s, 'QE', Z.id[i]);
}

/** Her own errand while she is between two moves. */
function rivalStep(m: Member, dt: number): boolean {
  const { s } = m;
  carry(m);
  if (memberStep(m, dt)) return true;
  if (s.daze > 0) return false;
  s.cd -= dt;
  const q = nearestBody(s.f, s.x, s.z, SIGHT);
  if (!q) {
    s.mode = ANIM.idle;
    s.vx = s.vz = 0;
    return true;
  }
  const d = hypot(q.x - s.x, q.z - s.z);
  const want = Math.atan2(q.x - s.x, q.z - s.z);
  s.yaw = lerpAngle(s.yaw, want, Math.min(1, dt * 4));
  if (d < COURT.QE.blow.range) {
    s.vx = s.vz = 0;
    s.mode = ANIM.idle;
    if (tryCast(m, q.key, q.x, q.z)) return true;
    if (s.cd <= 0 && (!TIDES.only || TIDES.only === 'blow')) {
      s.cd = s.def.rate;
      begin(m, 'blow', q.key, q.x, q.z);
    }
    pushApart(s, dt);
    return true;
  }
  s.vx = Math.sin(s.yaw) * s.def.spd;
  s.vz = Math.cos(s.yaw) * s.def.spd;
  s.mode = ANIM.move;
  pushApart(s, dt);
  return true;
}
/** Keeps the row under her and hands her its wounds. */
function carry(m: Member): void {
  const i = zRowOf(m.proxy, -1);
  if (i < 0) return;
  const taken = HULL - Z.hp[i];
  Z.hp[i] = HULL;
  Z.x[i] = m.s.x;
  Z.z[i] = m.s.z;
  Z.yaw[i] = m.s.yaw;
  Z.stun[i] = Z.slow[i] = 0;
  if (taken > 0) uDamage(m.s, taken, 'normal', -1, true);
  if (m.s.alive) return;
  zRemove(i);
  m.proxy = 0;
}
RIVAL.step = rivalStep;
