// The boss's lair (a building whose def has `lair`, the horde's hive 主巢): the king leaves on his scheduled wave.
// Outside Hell, destroying the hive also draws him out immediately. Nests send their troops out of the same door.

import type { Building } from '../buildings/buildings.ts';
import { BLD } from '../buildings/buildings.ts';
import { HELL } from '../data/game.ts';
import { ZTYPE } from '../data/zombies.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { fDist, nearestFree } from '../world/flow.ts';
import { cellIdx, cellX, cellZ } from '../world/grid.ts';
import { MAXZ, Z, zId, zSpawn } from '../zombies/zombies.ts';
import { bossEnrage, bossSpawned } from './boss-state.ts';
import { inHell } from './hell.ts';

/** The spot in front of a building's door: just outside its footprint, toward the command center. */
function door(b: Building): { x: number; z: number } {
  const a = Math.atan2(G.campZ - b.z, G.campX - b.x);
  const d = b.def.w / 2 + 2;
  return { x: b.x + Math.cos(a) * d, z: b.z + Math.sin(a) * d };
}

/** The door of the standing lair, or null when there is none. */
export function lairDoor(): { x: number; z: number } | null {
  const b = BLD.find((o) => o.alive && o.def.lair);
  return b ? door(b) : null;
}

const reached = (c: number): boolean => Number.isFinite(fDist[c]);

/** The door of standing building `id` (a nest its troops come out of), or null once it fell. */
export function nestDoor(id: number): { x: number; z: number } | null {
  const b = BLD[id];
  if (!b?.alive) return null;
  const p = door(b);
  const c = nearestFree(cellIdx(p.x, p.z), reached);
  return c < 0 ? null : { x: cellX(c), z: cellZ(c) };
}

/** The boss comes out at (x, z), enraged or not. */
export function bossOut(x: number, z: number, enraged: boolean): void {
  if (Z.n >= MAXZ) return;
  const i = zSpawn(ZTYPE.boss, x, z, true, inHell() ? HELL.kingWave : G.rules.waves);
  if (i < 0) return;
  G.bossSpawnT = 0;
  G.bossId = zId(i);
  bossSpawned();
  if (enraged) bossEnrage();
  EV.emit(E.bossSpawn, Z.x[i], 0, Z.z[i]);
}

/** Building b fell: when it was the lair and the boss is still inside, the boss comes out enraged. */
export function lairFell(b: Building): void {
  if (inHell() || !b.def.lair || G.bossId >= 0 || G.bossDead) return;
  const d = door(b);
  bossOut(d.x, d.z, true);
}
