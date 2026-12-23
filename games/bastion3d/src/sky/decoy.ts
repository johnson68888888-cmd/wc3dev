// The machines among the soldiers: each has a hidden soldier at its feet, so that the horde finds, crowds and hits it
// by the game's own rules. What that one suffers, the machine suffers.

import { COURT_KEY, COURT_STATS } from '../data/court-wild.ts';
import { UNIT } from '../data/sky-units.ts';
import { HUMAN } from '../sim/faction.ts';
import { type Soldier, uSpawn } from '../units/units.ts';
import { shoveZombie } from '../zombies/zombie-damage.ts';
import { Z } from '../zombies/zombies.ts';
import type { Fighter } from './fighter.ts';
import { alive, girth, WAR } from './war.ts';

export const FIGHTERS: Fighter[] = [];
const LIFE = 1e7;
/** Body of one hidden soldier (the ironclad's); a machine wider than that has four, one to each side. */
const { body: ONE } = COURT_STATS.T1;

export function field(f: Fighter): Fighter {
  FIGHTERS.push(f);
  // nothing on the ground reaches the falcon
  if (f.id === 'U02') return f;
  const n = UNIT[f.id].body > ONE * 1.25 ? 4 : 1;
  for (let k = 0; k < n; k++) f.decoys.push(uSpawn(COURT_KEY.T1, f.x, f.z, HUMAN));
  follow(f);
  return f;
}
export const machineOf = (s: Soldier): Fighter | undefined => FIGHTERS.find((f) => f.decoys.includes(s));

/** The hidden soldiers stand where the machine is, and are nobody once it is down. */
function follow(f: Fighter): void {
  const out = f.decoys.length > 1 ? UNIT[f.id].body - ONE : 0;
  for (const [k, s] of f.decoys.entries()) {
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
  for (let i = 0; i < Z.n; i++) {
    if (!alive(i)) continue;
    const [dx, dz] = [Z.x[i] - f.x, Z.z[i] - f.z];
    const d = Math.hypot(dx, dz) || 0.01;
    const deep = r + girth(i) - d;
    if (deep <= 0) continue;
    const by = Math.min(deep, 0.25);
    shoveZombie(i, (dx / d) * by, (dz / d) * by, by);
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
export function stepFighters(dt: number): void {
  for (const f of FIGHTERS) f.step(dt);
  for (const f of FIGHTERS) crowd(f);
  for (const f of FIGHTERS) follow(f);
}
export function dismiss(): void {
  FIGHTERS.length = 0;
}
/** One that needs mending most within `r` metres of (x, z), itself aside. */
export function worn(by: Fighter, r: number): Fighter | undefined {
  let best: Fighter | undefined;
  let least = 0.995;
  for (const f of FIGHTERS) {
    const share = f.hp / UNIT[f.id].hp;
    if (f === by || f.down || share >= least || Math.hypot(f.x - by.x, f.z - by.z) > r) continue;
    best = f;
    least = share;
  }
  return best;
}
export const mended = (f: Fighter, by: number): void => {
  WAR.mended += f.heal(by);
};
