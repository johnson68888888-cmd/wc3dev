// What the horde commander knows (design/faction-ai.md 6.3): the player's buildings its zombies have seen ('fair'
// sight) or all of them, the known guns and worth on each side, where a side's squad can wait outside their reach,
// and how many of each squad are alive, waiting at the line or still queued.

import { BLD, type Building } from '../buildings/buildings.ts';
import { HORDE } from '../data/ai.ts';
import { FACTION } from '../data/factions.ts';
import { isEnemy } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { SOL } from '../units/units.ts';
import { fDist, fNext } from '../world/flow.ts';
import { CAMP, CELL, cellX, cellZ, gBlock, HALF, N } from '../world/grid.ts';
import { HOLD, SQUADS } from '../zombies/squads.ts';
import { Z, ZSTATE, zGather, zHits } from '../zombies/zombies.ts';
import type { Horde } from './faction-state.ts';
import { hordeRow } from './horde-state.ts';

/** Known guns' damage per second and known buildings' cost on each side (DIRS4 order). */
export const SIDE_FIRE = new Float64Array(4);
export const WORTH = new Float64Array(4);
/** Per squad slot: zombies alive, waiting at its line, still queued. */
const LIVE = new Int32Array(SQUADS);
const AT = new Int32Array(SQUADS);
const QUEUED = new Int32Array(SQUADS);

const { dying: DYING } = ZSTATE;
const H = FACTION.horde;
const MAX_GUNS = 512;
/** Known guns this sense: x, z, reach (range + HORDE.rallyMargin). */
const GUN = new Float32Array(MAX_GUNS * 3);
let guns = 0;

/** Marks the enemy buildings a horde zombie (not a camp guard) stands within HORDE.see of. */
export function senseSeen(h: Horde): void {
  if (hordeRow().sight === 'buildings') return;
  for (const b of BLD) {
    if (!b?.alive || h.seen[b.id] === 1 || !isEnemy(H, b.f)) continue;
    if (!hordeSees(b.x, b.z)) continue;
    while (h.seen.length <= b.id) h.seen.push(0);
    h.seen[b.id] = 1;
  }
}

/** Live sight, also for soldiers on difficulties that reveal all buildings. */
export function hordeSees(x: number, z: number): boolean {
  const n = zGather(x, z, HORDE.see);
  const hits = zHits();
  for (let k = 0; k < n; k++) {
    const i = hits[k] as number;
    if (Z.f[i] === H && Z.state[i] !== DYING) return true;
  }
  return false;
}

export const hordeKnows = (h: Horde, b: Building): boolean => hordeRow().sight === 'buildings' || h.seen[b.id] === 1;

/** The side (DIRS4: east, west, south, north) of a point around the command centre. */
export function sideOf(x: number, z: number): number {
  const dx = x - CAMP.x;
  const dz = z - CAMP.z;
  return Math.abs(dx) >= Math.abs(dz) ? (dx >= 0 ? 0 : 1) : dz >= 0 ? 2 : 3;
}

/** Enemy soldiers' damage per second horde zombies see now, per side. */
const ARMY_NOW = new Float64Array(4);

/** Remembers where the enemy army stands (soldiers and heroes a horde zombie sees): a side keeps the most fire seen
 *  there, fading by HORDE.armyKeep each think, so the next wave's pick goes round the army, not only the towers. */
export function senseArmy(h: Horde): void {
  ARMY_NOW.fill(0);
  for (const s of SOL)
    if (s.alive && isEnemy(H, s.f) && hordeSees(s.x, s.z)) ARMY_NOW[sideOf(s.x, s.z)] += s.def.dmg / s.def.rate;
  for (let k = 0; k < 4; k++) h.army[k] = Math.max((h.army[k] as number) * HORDE.armyKeep, ARMY_NOW[k] as number);
}

/** Fills SIDE_FIRE, WORTH and the gun list from the buildings the commander knows. */
export function senseSides(h: Horde): void {
  SIDE_FIRE.fill(0);
  WORTH.fill(0);
  guns = 0;
  for (const b of BLD) {
    if (!b?.alive || !isEnemy(H, b.f) || !hordeKnows(h, b)) continue;
    const s = sideOf(b.x, b.z);
    WORTH[s] += b.def.gold + b.def.wood;
    const st = b.st;
    if (!b.done || !st.dmg || !st.rate || !st.range) continue;
    SIDE_FIRE[s] += (st.dmg * (st.multi ?? 1)) / st.rate;
    if (guns >= MAX_GUNS) continue;
    GUN[guns * 3] = b.x;
    GUN[guns * 3 + 1] = b.z;
    GUN[guns * 3 + 2] = st.range + HORDE.rallyMargin;
    guns++;
  }
}

function covered(c: number): boolean {
  const x = cellX(c);
  const z = cellZ(c);
  for (let g = 0; g < guns; g++) {
    const dx = x - (GUN[g * 3] as number);
    const dz = z - (GUN[g * 3 + 1] as number);
    const r = GUN[g * 3 + 2] as number;
    if (dx * dx + dz * dz <= r * r) return true;
  }
  return false;
}

/** The rally line of a squad from `side` (flow distance): walking the flow in from the side's middle spawn cell, the
 *  last cell no known gun reaches, never nearer than HORDE.rallyNear. Call after senseSides. */
export function rallyFor(side: number): number {
  const cells = G.sideCells[side];
  if (!cells?.length) return HORDE.rallyNear;
  let c = cells[cells.length >> 1] as number;
  let safe = c;
  for (let k = 0; k < HORDE.rallyWalk && !covered(c); k++) {
    safe = c;
    const nx = fNext[c];
    if (nx < 0 || gBlock[nx] === CELL.building) break;
    c = nx;
  }
  const d = fDist[safe];
  return Number.isFinite(d) ? Math.max(d, HORDE.rallyNear) : HORDE.rallyNear;
}

/** Counts each squad's zombies alive, at their line (within a metre of HOLD, the lines yieldStep mirrored) and still
 *  queued. Columns in locals: this walks the whole horde. */
export function senseSquads(): void {
  LIVE.fill(0);
  AT.fill(0);
  QUEUED.fill(0);
  const { sq, state, x, z } = Z;
  const fd = fDist;
  for (let i = 0, n = Z.n; i < n; i++) {
    const q = sq[i] as number;
    if (q === 0 || q > SQUADS || state[i] === DYING) continue;
    LIVE[q - 1]++;
    const ix = Math.floor((x[i] as number) + HALF);
    const iz = Math.floor((z[i] as number) + HALF);
    if (ix >= 0 && iz >= 0 && ix < N && iz < N && (fd[iz * N + ix] as number) <= (HOLD[q] as number) + 1) AT[q - 1]++;
  }
  for (const s of G.spawnQ) if (s.sq && s.sq <= SQUADS) QUEUED[s.sq - 1]++;
}

/** True when holding squad q should charge: enough of it waits at the line, or its last zombie spawned
 *  HORDE.wait s ago, or nothing is left of it. */
export function squadReady(h: Horde, q: number): boolean {
  const s = h.sq[q];
  if (!s?.hold) return false;
  const all = LIVE[q] + QUEUED[q];
  if (all === 0) return s.t >= 0;
  if (AT[q] >= all * HORDE.ready) return true;
  return QUEUED[q] === 0 && s.t >= 0 && G.time - s.t >= HORDE.wait;
}
