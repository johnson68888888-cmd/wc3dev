// The lab's machines among the soldiers: each has a hidden soldier at its feet, so that the horde finds, crowds and
// hits it by the game's own rules. What that one suffers, the machine suffers.

import { COURT_KEY, COURT_STATS } from '../../data/court-wild.ts';
import { UNIT } from '../../data/sky-units.ts';
import { HUMAN } from '../../sim/faction.ts';
import type { Fighter } from '../../sky/fighter.ts';
import { FIGHTERS } from '../../sky/roster.ts';
import { foesNear, shove } from '../../units/foes.ts';
import { type Soldier, uSpawn } from '../../units/units.ts';

const LIFE = 1e7;
/** Body of one hidden soldier (the ironclad's); a machine wider than that has four, one to each side. */
const { body: ONE } = COURT_STATS.T1;
/** The hidden soldiers of each machine, by its number. */
const DECOYS = new Map<number, Soldier[]>();

export function field(f: Fighter): Fighter {
  FIGHTERS.push(f);
  // nothing on the ground reaches the falcon
  if (f.id === 'U02') return f;
  const n = UNIT[f.id].body > ONE * 1.25 ? 4 : 1;
  DECOYS.set(
    f.who,
    Array.from({ length: n }, () => uSpawn(COURT_KEY.T1, f.x, f.z, HUMAN)),
  );
  follow(f);
  return f;
}
export const machineOf = (s: Soldier): Fighter | undefined =>
  DECOYS.size ? FIGHTERS.find((f) => DECOYS.get(f.who)?.includes(s)) : undefined;

/** The hidden soldiers stand where the machine is, and are nobody once it is down. */
function follow(f: Fighter): void {
  const all = DECOYS.get(f.who) ?? [];
  const out = all.length > 1 ? UNIT[f.id].body - ONE : 0;
  for (const [k, s] of all.entries()) {
    const turn = f.yaw + k * (Math.PI / 2);
    s.alive = !f.down;
    s.hp = LIFE;
    s.x = s.px = f.x + Math.sin(turn) * out;
    s.z = s.pz = f.z + Math.cos(turn) * out;
    s.yaw = s.pyaw = turn;
  }
}
/** Nobody stands inside a machine: the horde gives way to it, and machines to each other. */
function crowd(f: Fighter): void {
  if (f.down || f.id === 'U02') return;
  const r = UNIT[f.id].body;
  for (const q of foesNear(f.f, f.x, f.z, r)) {
    const [dx, dz] = [q.x - f.x, q.z - f.z];
    const d = Math.hypot(dx, dz) || 0.01;
    if (r + q.r > d) shove(q.key, dx / d, dz / d, Math.min(r + q.r - d, 0.25));
  }
  for (const o of FIGHTERS) {
    if (o === f || o.down || o.id === 'U02') continue;
    const [dx, dz] = [f.x - o.x, f.z - o.z];
    const d = Math.hypot(dx, dz) || 0.01;
    const deep = r + UNIT[o.id].body - d;
    if (deep <= 0) continue;
    const by = Math.min(deep, 0.08) * (UNIT[o.id].body / (r + UNIT[o.id].body));
    f.x += (dx / d) * by;
    f.z += (dz / d) * by;
  }
}
/** After the machines have moved. */
export function herd(): void {
  for (const f of FIGHTERS) crowd(f);
  for (const f of FIGHTERS) follow(f);
}
export const dismiss = (): void => DECOYS.clear();
