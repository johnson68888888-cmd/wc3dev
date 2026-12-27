// The lab's mages among the match's own people. One on our side has a hidden soldier at his feet, one against us a
// hidden row of the horde's table, so that everybody finds, crowds and hits him by the game's own rules; what that one
// suffers, he suffers.

import type { Mage } from '../../arcane/mage.ts';
import { MAGES } from '../../arcane/roster.ts';
import { KIN } from '../../data/arcane.ts';
import { COURT_KEY } from '../../data/court-wild.ts';
import type { FactionId } from '../../data/factions.ts';
import { ZRANK, ZTYPE } from '../../data/zombies.ts';
import { FLOW_F } from '../../sim/faction.ts';
import { foesNear, shove } from '../../units/foes.ts';
import type { Shape } from '../../units/guest.ts';
import { releaseSoldier, type Soldier, uSpawn } from '../../units/units.ts';
import { Z, zRemove, zRowOf, zSpawn } from '../../zombies/zombies.ts';

const HULL = 1e7;
const MEN = new Map<Mage, Soldier>();
const ROWS = new Map<Mage, number>();
export const heldBy = (s: Soldier): Mage | undefined => {
  for (const [m, own] of MEN) if (own === s && s.alive) return m;
  return undefined;
};
const mageIn = (i: number): Mage | undefined => {
  if (!ROWS.size) return undefined;
  for (const [m, id] of ROWS) if (id === Z.id[i]) return m;
  return undefined;
};
export const isStandIn = (i: number): boolean => !!mageIn(i);
export const shapeIn = (i: number): Shape | undefined => {
  const m = mageIn(i);
  return m && { body: m.kin.body, high: m.kin.high };
};
export function dismissAll(): void {
  MEN.clear();
  ROWS.clear();
}
function man(m: Mage): void {
  let s = MEN.get(m);
  if (m.down) {
    if (s) releaseSoldier(s);
    return;
  }
  if (!s?.alive) {
    s = uSpawn(KIN[m.id].tall > 3 ? COURT_KEY.T1 : COURT_KEY.PB, m.x, m.z, m.f as FactionId);
    MEN.set(m, s);
  }
  s.hp = HULL;
  s.x = s.px = m.x;
  s.z = s.pz = m.z;
  s.yaw = s.pyaw = m.yaw;
}
function row(m: Mage): void {
  const id = ROWS.get(m);
  let i = id === undefined ? -1 : zRowOf(id, -1);
  if (m.down) {
    if (i >= 0) zRemove(i);
    ROWS.delete(m);
    return;
  }
  if (i < 0) {
    i = zSpawn(ZTYPE.fat, m.x, m.z);
    Z.rank[i] = ZRANK.stag;
    Z.f[i] = FLOW_F;
    Z.hp[i] = Z.mhp[i] = HULL;
    ROWS.set(m, Z.id[i]);
  }
  const taken = HULL - Z.hp[i];
  Z.hp[i] = HULL;
  Z.x[i] = m.x;
  Z.z[i] = m.z;
  Z.yaw[i] = m.yaw;
  Z.stun[i] = Z.slow[i] = 0;
  if (taken > 0) m.take(taken);
}
/** Nobody stands inside anybody. */
function part(m: Mage): void {
  if (m.down) return;
  const { body } = m.kin;
  for (const q of foesNear(m.f, m.x, m.z, body)) {
    const [dx, dz] = [q.x - m.x, q.z - m.z];
    const d = Math.hypot(dx, dz) || 0.01;
    if (body + q.r > d) shove(q.key, dx / d, dz / d, Math.min(body + q.r - d, 0.2));
  }
  for (const o of MAGES) {
    if (o === m || o.down) continue;
    const [dx, dz] = [m.x - o.x, m.z - o.z];
    const d = Math.hypot(dx, dz) || 0.01;
    const deep = body + o.kin.body - d;
    if (deep <= 0) continue;
    const by = Math.min(deep, 0.08) * (o.kin.body / (body + o.kin.body));
    m.x += (dx / d) * by;
    m.z += (dz / d) * by;
  }
}
/** After the mages have moved. */
export function standIn(): void {
  for (const m of MAGES) part(m);
  for (const m of MAGES) (m.f === FLOW_F ? row : man)(m);
  for (const [m, s] of MEN) {
    if (MAGES.includes(m)) continue;
    releaseSoldier(s);
    MEN.delete(m);
  }
  for (const [m, id] of ROWS) {
    if (MAGES.includes(m)) continue;
    const i = zRowOf(id, -1);
    if (i >= 0) zRemove(i);
    ROWS.delete(m);
  }
}
