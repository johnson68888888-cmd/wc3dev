// A nest under attack calls defenders (design/horde-buildings.md 5.1): while a player unit hit it lately, the horde
// buys troops at its door until enough stand near it or are on their way, by the attackers' number, with all its
// essence, reserve included (a nest standing is worth more than the next wave). Only the world is read (zombies
// near the nest, troops queued at its door), so no state of its own is kept.
import { BLD, type Building } from '../buildings/buildings.ts';
import { RAISE, TROOPS as T } from '../data/horde-buildings.ts';
import { canHit } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { SOL } from '../units/units.ts';
import { Z, ZSTATE, zGather, zHits } from '../zombies/zombies.ts';
import { hordeMay } from './horde-plan.ts';
import { HORDE_F, horde } from './horde-state.ts';
import { buyAt } from './horde-troops.ts';

const H = HORDE_F;
const near = (x: number, z: number, b: Building, r: number): boolean => (x - b.x) ** 2 + (z - b.z) ** 2 <= r * r;

/** Player soldiers within RAISE.threatR m of nest b. */
function attackers(b: Building): number {
  let n = 0;
  for (const s of SOL) if (s.alive && canHit(H, s.f) && near(s.x, s.z, b, RAISE.threatR)) n++;
  return n;
}

/** Horde zombies near nest b and troops queued at its door. */
function defenders(b: Building): number {
  let n = 0;
  const count = zGather(b.x, b.z, T.defendR);
  const hits = zHits();
  for (let k = 0; k < count; k++) {
    const i = hits[k];
    if (Z.f[i] === H && Z.state[i] === ZSTATE.active) n++;
  }
  for (const q of G.spawnQ) if (q.at === b.id) n++;
  return n;
}

/** Each step: every grown nest hit within TROOPS.defendT s tops up its defenders. */
export function guardNests(): void {
  if (!horde()?.full || G.finalSpawned || G.over || !hordeMay('defend')) return;
  for (const b of BLD) {
    if (
      !b.alive ||
      !b.done ||
      b.f !== H ||
      (b.def.key !== 'hive' && b.def.key !== 'nest') ||
      G.time - b.hitT >= T.defendT
    )
      continue;
    const need = Math.min(T.guardMax, Math.ceil(attackers(b) * T.guardPer)) - defenders(b);
    if (need > 0 && !buyAt(b, need, 0)) return;
  }
}
