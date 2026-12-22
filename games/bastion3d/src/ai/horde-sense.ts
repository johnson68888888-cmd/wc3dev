// Local sight and remembered defenses, updated at commander frequency.

import { BLD, type Building } from '../buildings/buildings.ts';
import { HORDE } from '../data/ai.ts';
import { FACTION } from '../data/factions.ts';
import { INDUSTRY } from '../data/horde-industry.ts';
import { isEnemy } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { SOL } from '../units/units.ts';
import { fDist, fNext } from '../world/flow.ts';
import { CAMP, CELL, cellX, cellZ, gBlock, HALF, N } from '../world/grid.ts';
import { HOLD, SQUADS } from '../zombies/squads.ts';
import { Z, ZSTATE, zGather, zHits } from '../zombies/zombies.ts';
import type { Horde } from './faction-state.ts';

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

/** Retain the last observed state, including a destroyed building until its location has been checked again. */
export function senseSeen(h: Horde): void {
  const reports = h.industry.reports;
  for (let j = reports.length - 1; j >= 0; j--) {
    const r = reports[j];
    if (G.time - r.time > INDUSTRY.intel || (hordeSees(r.x, r.z) && !BLD[r.id]?.alive)) {
      reports.splice(j, 1);
      h.seen[r.id] = 0;
    }
  }
  observeBuildings(h);
}
function observeBuildings(h: Horde) {
  for (const b of BLD) {
    if (!b?.alive || !isEnemy(H, b.f) || !hordeSees(b.x, b.z)) continue;
    recordBuilding(h, b);
  }
}
function recordBuilding(h: Horde, b: Building) {
  const reports = h.industry.reports;
  const st = b.st;
  const data = {
    id: b.id,
    key: b.def.key,
    x: b.x,
    z: b.z,
    time: G.time,
    fire: b.done && st.dmg && st.rate ? (st.dmg * (st.multi ?? 1)) / st.rate : 0,
    range: st.range ?? 0,
    worth: b.def.gold + b.def.wood,
    wall: !!b.def.wall,
    pierce: st.atkType === 'pierce',
  };
  while (h.seen.length <= b.id) h.seen.push(0);
  const j = h.seen[b.id] ? reports.findIndex((r) => r.id === b.id) : -1;
  if (j >= 0) reports[j] = data;
  else reports.push(data);
  h.seen[b.id] = 1;
}
/** Only active scouts and fighters contribute to live sight. */
export function hordeSees(x: number, z: number): boolean {
  const n = zGather(x, z, HORDE.see);
  const hits = zHits();
  for (let k = 0; k < n; k++) {
    const i = hits[k] as number;
    if (Z.f[i] === H && Z.state[i] === ZSTATE.active) return true;
  }
  return false;
}

export const hordeKnows = (h: Horde, b: Building): boolean => h.seen[b.id] === 1;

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
    if (s.alive && !s.dying && !(s.def.hero && G.hero.st.windwalk > 0) && isEnemy(H, s.f) && hordeSees(s.x, s.z))
      ARMY_NOW[sideOf(s.x, s.z)] += s.def.dmg / s.def.rate;
  for (let k = 0; k < 4; k++) h.army[k] = Math.max((h.army[k] as number) * HORDE.armyKeep, ARMY_NOW[k] as number);
}

/** Fills SIDE_FIRE, WORTH and the gun list from the buildings the commander knows. */
export function senseSides(h: Horde): void {
  SIDE_FIRE.fill(0);
  WORTH.fill(0);
  guns = 0;
  for (const b of h.industry.reports) {
    const s = sideOf(b.x, b.z);
    WORTH[s] += b.worth;
    if (!b.fire) continue;
    SIDE_FIRE[s] += b.fire;
    if (guns >= MAX_GUNS) continue;
    GUN[guns * 3] = b.x;
    GUN[guns * 3 + 1] = b.z;
    GUN[guns * 3 + 2] = b.range + HORDE.rallyMargin;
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
