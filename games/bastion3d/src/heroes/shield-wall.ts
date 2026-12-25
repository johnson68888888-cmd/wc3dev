// The iron guard's ring of shields (盾墙, 不屈): while it stands no lesser zombie is inside it. It throws them out when
// it lands and once more as it bursts; in between they can only beat on the steel.

import { HEFT } from '../data/foe-stats.ts';
import { foeRow } from '../data/foes.ts';
import { BODY } from '../data/girth.ts';
import { SHIELD_RING } from '../data/shield-ring.ts';
import { ZT } from '../data/zombies.ts';
import { E, EV } from '../sim/events.ts';
import { canHit } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { SOL, type Soldier } from '../units/units.ts';
import { SLIDE, slideBody } from '../world/grid.ts';
import { sizeOf } from '../zombies/stand.ts';
import { MAX_RAD, Z, ZSTATE, zGather, zHits } from '../zombies/zombies.ts';
import { ringOf, ringUp } from './shield-ring.ts';

const { dying: DYING } = ZSTATE;

/** Zombie i beat on soldier `s`: the shield between them rings. */
export function shieldStruck(s: Soldier, i: number): void {
  if (ringOf(s)) EV.emit(E.shieldHit, Z.x[i], 0, Z.z[i]);
}

/** Per step, after the zombies moved: puts every lesser zombie outside the ring. */
export function shieldWallStep(dt: number): void {
  const ring = ringUp();
  const s = SOL[G.hero.slot];
  if (!ring || !s?.alive) return;
  const left = G.hero.st[ring];
  const age = G.hero.stFull[ring] - left - SHIELD_RING.land;
  if (age < 0) return;
  const { out, throw: far } = SHIELD_RING[ring];
  const rim = out + (age < SHIELD_RING.blast || left < SHIELD_RING.burst ? far : 0);
  const n = zGather(s.x, s.z, rim + MAX_RAD);
  const hits = zHits();
  for (let k = 0; k < n; k++) {
    const i = hits[k];
    if (Z.state[i] === DYING || !canHit(Z.f[i], s.f)) continue;
    const heft = foeRow(Z.type[i], Z.rank[i], Z.host[i]).heft;
    if (heft >= HEFT.giant) continue;
    const heavy = heft >= HEFT.heavy;
    putOut(i, s, heavy ? out : rim, dt * (heavy ? SHIELD_RING.heavySpeed : SHIELD_RING.speed));
  }
}

/** Moves zombie i straight away from `s`, `most` metres at most, until its body clears `rim`. Terrain stops it. */
function putOut(i: number, s: Soldier, rim: number, most: number): void {
  const dx = Z.x[i] - s.x;
  const dz = Z.z[i] - s.z;
  const d = Math.sqrt(dx * dx + dz * dz);
  const { rad } = ZT[Z.type[i]];
  const go = Math.min(most, rim + BODY[sizeOf(i)] - d);
  if (go <= 0) return;
  SLIDE[0] = Z.x[i];
  SLIDE[1] = Z.z[i];
  // one standing on the very spot goes the way it faces
  SLIDE[2] = (d > 1e-3 ? dx / d : Math.sin(Z.yaw[i])) * go;
  SLIDE[3] = (d > 1e-3 ? dz / d : Math.cos(Z.yaw[i])) * go;
  SLIDE[4] = rad;
  slideBody();
  Z.x[i] = SLIDE[0];
  Z.z[i] = SLIDE[1];
}
