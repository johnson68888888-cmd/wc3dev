// Corpse piles: DYING zombies counted per 2 m cell each step (derived from Z, never saved) slow living walkers;
// a corpse on burning ground is cremated. The boss and burning zombies are exempt.
import { PILE } from '../data/corpse-pile.ts';
import { ZOMBIE, ZTYPE } from '../data/zombies.ts';
import { cellIdx, gFire, HALF, N } from '../world/grid.ts';
import { Z, ZSTATE, zRemove } from './zombies.ts';

const { dying: DYING } = ZSTATE;
const { boss: BOSS } = ZTYPE;
const CELL2 = 2;

let empty = true;
let side = 0;
let pile = new Uint8Array(0);

/** Index of the 2 m cell holding (x, z), -1 off the map. */
function pileCell(x: number, z: number): number {
  const ix = Math.floor((x + HALF) / CELL2);
  const iz = Math.floor((z + HALF) / CELL2);
  return ix < 0 || iz < 0 || ix >= side || iz >= side ? -1 : iz * side + ix;
}

/** Whether corpse i is past its time (silent) or on burning ground (cremated: fuels the cell). */
function gone(i: number): boolean {
  if (Z.mt[i] > (Z.type[i] === BOSS ? ZOMBIE.bossCorpseT : ZOMBIE.corpseT)) return true;
  const c = cellIdx(Z.x[i], Z.z[i]);
  if (c < 0 || gFire[c] === 0) return false;
  gFire[c] = Math.min(255, gFire[c] + PILE.fuel);
  return true;
}

/** Start of a zombie step: corpses age (removed after corpseT), burn up on burning ground, the rest (not the boss's)
 *  are counted per 2 m cell. */
export function pileBegin(dt: number): void {
  const first = Z.state.indexOf(DYING);
  empty = first < 0 || first >= Z.n;
  if (empty) return;
  const s = Math.ceil(N / CELL2);
  if (s !== side) {
    side = s;
    pile = new Uint8Array(s * s);
  } else pile.fill(0);
  for (let i = Z.n - 1; i >= 0; i--) {
    if (Z.state[i] !== DYING) continue;
    Z.mt[i] += dt;
    if (gone(i)) zRemove(i);
    else if (Z.type[i] !== BOSS) pileAdd(i);
  }
}

function pileAdd(i: number): void {
  const p = pileCell(Z.x[i], Z.z[i]);
  if (p >= 0 && pile[p] < PILE.cap) pile[p]++;
}

/** Walking speed factor of zombie i from the corpses on its cell: 1 down to 1 - PILE.slow. */
export function pileSpeed(i: number): number {
  if (empty || Z.burn[i] > 0) return 1;
  const p = pileCell(Z.x[i], Z.z[i]);
  return p < 0 ? 1 : 1 - (PILE.slow * pile[p]) / PILE.cap;
}
