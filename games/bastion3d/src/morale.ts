// Morale: whether a soldier is outnumbered by awake zombies close by (stateless, no RNG, no allocation).
import { MORALE } from './data/morale.ts';
import { SQ, solGather, solHits } from './soldier-grid.ts';
import { SOL, type Soldier } from './units.ts';
import { Z, ZSTATE, zEach } from './zombies.ts';

const { active: ACTIVE } = ZSTATE;
const R2 = MORALE.r * MORALE.r;
let sx = 0;
let sz = 0;
let awake = 0;
const countZombie = (i: number, d2: number): void => {
  if (d2 <= R2 && Z.state[i] === ACTIVE) awake++;
};

/** Heroes and iron guards never waver; others are shaken when awake zombies within MORALE.r number at least
 *  minZombies and more than ratio × the living allies there. */
export function shaken(s: Soldier): boolean {
  if (s.def.hero) return false;
  sx = s.x;
  sz = s.z;
  awake = 0;
  zEach(sx, sz, MORALE.r, countZombie);
  if (awake < MORALE.minZombies) return false;
  SQ[0] = sx;
  SQ[1] = sz;
  SQ[2] = MORALE.r;
  const n = solGather();
  const hits = solHits();
  let allies = 0;
  for (let q = 0; q < n; q++) {
    const o = SOL[hits[q]];
    if (o === s || !o.alive) continue;
    const dx = o.x - sx;
    const dz = o.z - sz;
    allies += +(dx * dx + dz * dz <= R2);
  }
  return awake > MORALE.ratio * allies;
}
