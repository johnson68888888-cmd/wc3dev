// Only the deputy may recall a failed assault. Manual attack-move orders keep their player intent.

import { BLD, type Building } from '../buildings/buildings.ts';
import { inspectable } from '../buildings/scout.ts';
import { ARMY as A } from '../data/army.ts';
import { canHit, HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { soldierPower } from '../units/power.ts';
import { SOL } from '../units/units.ts';
import { zInSight } from '../world/vision.ts';
import { Z, ZSTATE, zGather, zHits } from '../zombies/zombies.ts';
import type { ArmyState } from './army-state.ts';

const D = A.siege;
const ranks = new Int32Array(A.sortie + 1);

let total = 0;
/** Power of the soldiers fit to march past each squad's home guard; `total` takes the guards in too. */
export function fieldPower(a: ArmyState): number {
  ranks.fill(0);
  total = 0;
  let field = 0;
  for (let i = 0; i < SOL.length; i++) {
    const s = SOL[i];
    if (!s.alive || !s.ai || s.def.hero || s.def.summon || s.f !== HUMAN) continue;
    const q = a.ids[i] === s.id ? a.squad[i] : A.sortie;
    const rank = ranks[q]++;
    if (s.enter >= 0 || s.hp < s.def.hp * A.wound) continue;
    const p = soldierPower(s);
    total += p;
    if (q === A.sortie || rank >= A.garrison) field += p;
  }
  return field;
}

/** In the last stand, release the reserve only if needed to field a viable force and the town is quiet. */
export function expedition(a: ArmyState): boolean {
  a.siege.release = false;
  if (fieldPower(a) >= A.push.power) return true;
  if (total < A.push.power || a.sides.some((s) => s.pressure > 0)) return false;
  a.siege.release = true;
  return true;
}

function overrun(b: Building, strength: number): boolean {
  const n = zGather(b.x, b.z, D.radius);
  const hits = zHits();
  let enemies = 0;
  for (let k = 0; k < n; k++) {
    const i = hits[k];
    if (Z.state[i] === ZSTATE.active && canHit(HUMAN, Z.f[i]) && zInSight(i) && ++enemies >= strength * D.odds)
      return true;
  }
  return false;
}

function marchTime(b: Building): number {
  let t = 0;
  for (const s of SOL)
    if (s.alive && s.ai && s.f === HUMAN && !s.def.hero && s.enter < 0)
      t = Math.max(t, (Math.hypot(s.x - b.x, s.z - b.z) * A.detour) / s.def.spd);
  return t;
}
// A march to a remembered location starts the retreat clock without reading hidden health.
function observeSiege(a: ArmyState, b: Building): boolean {
  const w = a.siege;
  const seen = inspectable(b);
  if (w.target !== b.id) {
    w.target = b.id;
    // The long march on the hive is not idle time: its clock starts once the slowest marcher could have arrived.
    w.since = G.time + (w.storm ? marchTime(b) : 0);
    w.hp = seen ? b.hp : -1;
  } else if (seen && w.hp < 0) w.hp = b.hp;
  return seen;
}

function stalled(a: ArmyState, b: Building): boolean {
  const w = a.siege;
  const seen = observeSiege(a, b);
  let near = 0;
  let ready = 0;
  for (const s of SOL) {
    if (!s.alive || !s.ai || s.def.hero || s.def.summon || s.f !== HUMAN || s.enter >= 0 || s.hp < s.def.hp * A.wound)
      continue;
    ready++;
    if ((s.x - b.x) ** 2 + (s.z - b.z) ** 2 <= D.radius ** 2) near++;
  }
  if (near && overrun(b, ready)) return true;
  if (G.time - w.since < D.window) return false;
  if (!seen || w.hp - b.hp < b.mhp * D.progress) return true;
  w.since = G.time;
  w.hp = b.hp;
  return false;
}

export const recalling = (a: ArmyState): boolean => a.siege.until > G.time;

export function watchSiege(a: ArmyState): void {
  const w = a.siege;
  const b = BLD[a.nest];
  if (!recalling(a) && a.push && b?.alive) {
    if (!stalled(a, b)) return;
    w.until = G.time + D.regroup;
  }
  w.target = -1;
  w.release = false;
  w.storm = false;
  if (!recalling(a)) return;
  a.camp = a.nest = -1;
  a.push = false;
}
