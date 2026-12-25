// Spreading ground (腐土, design/horde-buildings.md 4): the claim of each building of a 'spread' faction grows out to
// its terr radius while it stands and shrinks to nothing once it fell; fire burns cells of it back for a while. On its
// own ground the faction's crowd heals; its buildings with no claim of their own decay off it. A rot lane grows from a
// nest toward a new nest's spot (ai/horde-raise.ts). Redrawn every ROT.tick.

import { eachDiscCell } from '@wc3dev/rts/sim';
import type { Lane } from '../ai/faction-state.ts';
import { nestGrowth } from '../ai/horde-economy.ts';
import { horde } from '../ai/horde-state.ts';
import { BDEF } from '../data/buildings.ts';
import { FACTION_COUNT, FACTIONS } from '../data/factions.ts';
import { RAISE, ROT } from '../data/horde-buildings.ts';
import { DOCTRINE_FX } from '../data/studies.ts';
import { BLOOD_THIRST } from '../data/thornwood-skills.ts';
import { holds, TERR_SPREAD, terrBit } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { drainedZombie } from '../thornwood/marks.ts';
import { cellIdx, gFire, gFireWords, gRotBlock, HALF, LAYOUT, N, terrData } from '../world/grid.ts';
import { Z, ZSTATE } from '../zombies/zombies.ts';
import { BLD, type Building, bDestroy } from './buildings.ts';
import { warded } from './outposts.ts';

/** [f]: 1 when faction f's ground spreads. */
const SPREADS = Uint8Array.from({ length: FACTION_COUNT }, (_, f) => +(FACTIONS[f].terr === 'spread'));
const spreads = (b: Building): boolean => SPREADS[b.f] === 1 && b.def.terr > 0;

/** Moves b's claim by `t` s; true when it reached anything (it is drawn this tick). */
function grow(b: Building, t: number): boolean {
  const was = b.claim;
  const max = b.def.terr;
  b.claim = b.alive ? Math.min(max, was + ROT.grow * t * nestGrowth()) : Math.max(0, was - (max / ROT.recede) * t);
  return was > 0 || b.claim > 0;
}

let clearMask = 0;
const clearCell = (c: number): void => {
  terrData[c] &= clearMask;
};
let stampBit = 0;
const stampCell = (c: number): void => {
  if (gRotBlock[c] <= G.time) terrData[c] |= stampBit;
};

/** Calls fn on the cells of lane l as far as grown: a strip RAISE.lane m wide from its nest, and once it reached the
 *  spot a disc that holds a nest's footprint. */
function laneCells(l: Lane, fn: (c: number) => void): void {
  const src = BLD[l.src];
  if (!src) return;
  const dx = (l.x - src.x) / l.d;
  const dz = (l.z - src.z) / l.d;
  for (let t = 0; t <= l.len; t++) {
    const x = Math.floor(src.x + dx * t + HALF);
    eachDiscCell(N, x, Math.floor(src.z + dz * t + HALF), RAISE.lane, fn);
  }
  if (l.len >= l.d) eachDiscCell(N, Math.floor(l.x + HALF), Math.floor(l.z + HALF), BDEF.nest.w * 0.75 + 1, fn);
}

const laneF = (l: Lane): number => BLD[l.src]?.f ?? 0;

/** Clears spread bits in each moving claim's square and the lane (and `gone`, a lane just dropped), then stamps every
 *  claim (claims overlap) and the lane. */
function redraw(gone: Lane | null = null): void {
  const l = horde()?.lane ?? null;
  for (const b of BLD) {
    if (!spreads(b) || (b.claim <= 0 && !b.alive)) continue;
    clearMask = ~terrBit(b.f);
    const r = b.def.terr + b.def.w / 2 + 1;
    eachDiscCell(N, Math.floor(b.x + HALF), Math.floor(b.z + HALF), r * Math.SQRT2, clearCell);
  }
  for (const k of [gone, l]) {
    if (!k) continue;
    clearMask = ~terrBit(laneF(k));
    laneCells(k, clearCell);
  }
  for (const b of BLD) {
    if (!spreads(b) || b.claim <= 0) continue;
    stampBit = terrBit(b.f);
    eachDiscCell(N, Math.floor(b.x + HALF), Math.floor(b.z + HALF), b.claim + b.def.w / 2, stampCell);
  }
  if (l) {
    stampBit = terrBit(laneF(l));
    laneCells(l, stampCell);
  }
  LAYOUT.terrVer++;
}

/** Ends the horde's lane (rooted, or its nest fell) and takes its rot back. */
export function dropLane(): void {
  const h = horde();
  const l = h?.lane;
  if (!h || !l) return;
  h.lane = null;
  redraw(l);
}

/** Grows the lane by `t` s; drops it once its nest fell. True when it moved. */
function growLane(t: number): boolean {
  const l = horde()?.lane;
  if (!l) return false;
  if (!BLD[l.src]?.alive) {
    dropLane();
    return false;
  }
  if (l.len >= l.d) return false;
  l.len = Math.min(l.d, l.len + ROT.grow * t * nestGrowth());
  return true;
}

/** Fire on spreading ground keeps it off the cell for ROT.burnBlock s; true when any cell burned. */
function burnBack(): boolean {
  let any = false;
  for (let w = 0; w < gFireWords.length; w++) {
    if (gFireWords[w] === 0) continue;
    for (let c = w * 4; c < w * 4 + 4; c++) {
      if (gFire[c] === 0 || (terrData[c] & TERR_SPREAD) === 0) continue;
      gRotBlock[c] = G.time + (G.doctrines.alchemy ? DOCTRINE_FX.alchemy.barren : ROT.burnBlock);
      any = true;
    }
  }
  return any;
}

/** The crowd of a spreading faction heals on its own ground. */
function heal(t: number): void {
  for (let i = 0; i < Z.n; i++) {
    const f = Z.f[i];
    if (SPREADS[f] === 0 || Z.state[i] === ZSTATE.dying || Z.hp[i] >= Z.mhp[i]) continue;
    if (!holds(terrData, cellIdx(Z.x[i], Z.z[i]), f)) continue;
    const gain = ROT.heal * Z.mhp[i] * t * (warded(f, Z.x[i], Z.z[i]) ? 2 : 1);
    Z.hp[i] = Math.min(Z.mhp[i], Z.hp[i] + gain * (drainedZombie(i) ? BLOOD_THIRST.heal : 1));
  }
}

/** Buildings of a spreading faction with no claim of their own (towers, pools) decay off its ground. */
function decay(t: number): void {
  for (const b of BLD) {
    if (!b.alive || SPREADS[b.f] === 0 || b.def.terr > 0 || b.def.cradle || holds(terrData, cellIdx(b.x, b.z), b.f))
      continue;
    b.hp -= ROT.decay * b.mhp * t;
    if (b.hp <= 0) bDestroy(b);
  }
}

/** Per step: every ROT.tick s, grows and shrinks the claims, burns them back, redraws, heals and decays. */
export function rotStep(dt: number): void {
  if (TERR_SPREAD === 0) return;
  const every = Math.max(1, Math.round(ROT.tick / dt));
  if (G.step % every !== 0) return;
  const t = every * dt;
  let moved = false;
  for (let k = 0; k < BLD.length; k++) if (spreads(BLD[k]) && grow(BLD[k], t)) moved = true;
  if (growLane(t)) moved = true;
  if (burnBack()) moved = true;
  if (!moved) return;
  redraw();
  heal(t);
  decay(t);
}
