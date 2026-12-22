// After the boss falls, fan out across alternating lanes to find stragglers hidden in the fog.

import { finalBossDown } from '../boss/hell.ts';
import { ARMY } from '../data/army.ts';
import { BDEF } from '../data/buildings.ts';
import { SKILL } from '../data/skills.ts';
import { canHit } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import type { Soldier } from '../units/units.ts';
import { CAMP, CELL, cellIdx, cellX, cellZ, gBlock, HALF } from '../world/grid.ts';
import { inSight, zInSight } from '../world/vision.ts';
import { Z, ZSTATE } from '../zombies/zombies.ts';
import { playerDeputy } from './control-state.ts';
import { issue } from './issue.ts';
import { go } from './march.ts';

export function searchRemnants(s: Soldier): boolean {
  if (!G.finalSpawned || !G.waveLeft || !finalBossDown() || !playerDeputy().army) return false;
  if (extendedSweep()) return sweep(s);
  if (G.waveLeft > ARMY.searchLeft) return false;
  if (s.tid !== -1) return true;
  for (let i = 0; i < Z.n; i++) {
    if (zInSight(i) && Z.state[i] === ZSTATE.active && canHit(s.f, Z.f[i])) return go(s, Z.x[i], Z.z[i], true);
  }
  if (s.def.hero) clearBrush(s);
  const width = 2 * HALF - ARMY.lane;
  const lanes = Math.ceil(width / ARMY.lane);
  const pass = Math.floor((G.time * s.def.spd) / (ARMY.lane * ARMY.searchDetour));
  const index = pass + s.slot * lanes;
  const row = Math.floor(index / lanes) % lanes;
  const offset = ((Math.floor(index / (lanes * lanes)) % 2) * ARMY.lane) / 2;
  const x = (row % 2 ? 1 : -1) * ((((index % lanes) + 0.5) * width) / lanes - width / 2);
  const z = offset + ((row + 0.5) * width) / lanes - width / 2;
  return s.slot % 2 ? go(s, z, x, true) : go(s, x, z, true);
}

// The last sleepers can wake inside an isolated grove. Open a route at a visible forest edge far from town.
const flare = { t: 'cast' as const, skill: 'flare' as const, x: 0, z: 0 };
function edge(s: Soldier, c: number): boolean {
  const x = cellX(c);
  const z = cellZ(c);
  return inSight(x, z) && gBlock[c] === CELL.tree && Math.hypot(s.x - x, s.z - z) <= SKILL.flare.range;
}
function clearBrush(s: Soldier): void {
  if (!G.hero.skills.flare || G.hero.cd.flare > 0) return;
  const r = SKILL.flare.range;
  if (Math.hypot(s.x - CAMP.x, s.z - CAMP.z) < 2 * BDEF.cc.terr + r) return;
  for (let dz = -r; dz <= r; dz++)
    for (let dx = -r; dx <= r; dx++) {
      const c = cellIdx(s.x + dx, s.z + dz);
      if (c < 0 || !edge(s, c)) continue;
      flare.x = cellX(c);
      flare.z = cellZ(c);
      issue(flare);
      return;
    }
}

// A ridge can hold more than the usual handful of stragglers. Keep the same goal long enough to get
// around a mountain. The clock and public count determine the route, never hidden hostile positions.
export function extendedSweep(): boolean {
  return (
    G.finalSpawned &&
    G.waveLeft > 0 &&
    G.waveLeft <= ARMY.sweepLeft &&
    G.time - G.nextWave >= G.rules.waveGap * ARMY.sweepDelay
  );
}
function sweep(s: Soldier) {
  if (s.tid !== -1) return true;
  for (let i = 0; i < Z.n; i++) {
    if (Z.wave[i] && Z.state[i] === ZSTATE.active && zInSight(i) && canHit(s.f, Z.f[i]))
      return go(s, Z.x[i], Z.z[i], true);
  }
  if (s.def.hero) clearBrush(s);
  const pass = Math.floor((G.time - G.nextWave) / ARMY.sweepSeconds);
  const angle = Math.PI * (3 - Math.sqrt(5)) * (s.slot + pass);
  const dx = Math.sin(angle);
  const dz = Math.cos(angle);
  const radius =
    (HALF * ARMY.sweepDepth[(pass + s.slot) % ARMY.sweepDepth.length]) / Math.max(Math.abs(dx), Math.abs(dz));
  return go(s, dx * radius, dz * radius, true);
}
