// Scenario setup for the isolated model lab. No renderer, UI or persistent game state.
import { BLD, placeBuilding } from '../buildings/buildings.ts';
import { setLevel } from '../buildings/upgrade.ts';
import type { MapLayer } from '../data/map-layer.ts';
import { EXHIBITS, type Exhibit } from '../data/model-lab.ts';
import { ZRANK, ZTYPE } from '../data/zombies.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { mapReset } from '../scenario/triggers.ts';
import { uClear, uSpawn } from '../units/units.ts';
import { makeWitch } from '../zombies/witch.ts';
import { makeElite } from '../zombies/zombie-power.ts';
import { Z, ZSTATE, zClear, zIndex, zSpawn } from '../zombies/zombies.ts';

function spawnEnemy(a: Extract<Exhibit, { enemy: string }>) {
  const { x, z } = a;
  const i = zSpawn(ZTYPE[a.enemy], x, z);
  if (i < 0) throw Error('Model lab enemy capacity exceeded');
  if (a.rank === 'witch') makeWitch(i);
  else if (a.rank === 'bloat') Z.rank[i] = ZRANK.bloat;
  else if (a.rank) makeElite(i, ZRANK[a.rank]);
  Z.yaw[i] = Z.pyaw[i] = 0;
}
function spawn(a: Exhibit) {
  const { x, z } = a;
  if ('building' in a) {
    // Odd footprints snap to half cells. Reuse the preplaced keep even if the catalogue order changes.
    const existing = BLD.find((b) => b.def.key === a.building && Math.abs(b.x - x) <= 0.5 && Math.abs(b.z - z) <= 0.5);
    const b = existing ?? placeBuilding(a.building, x, z, true);
    if (a.level) setLevel(b, a.level);
    b.seen = true;
  } else if ('unit' in a) {
    const s = uSpawn(a.unit, x, z);
    s.ai = false;
    s.yaw = s.pyaw = 0;
  } else if ('enemy' in a) {
    spawnEnemy(a);
  }
}
function landmarks() {
  const sites: MapLayer['sites'][number][] = [];
  LAYER.sites = [];
  for (const a of EXHIBITS)
    if ('site' in a) {
      sites.push({ id: String(sites.length), kind: a.site, at: [0, 0] });
      LAYER.sites.push({ x: a.x, z: a.z });
    }
  LAYER.doc = { sites, camps: [], zones: [], triggers: [], features: [] };
  mapReset();
}
export function engage(): void {
  const count = Z.n;
  for (let i = 0; i < count; i++) {
    if (Z.rank[i] !== ZRANK.witch) continue;
    Z.cast[i] = 1.5;
    for (let j = 0; j < 3; j++) {
      const c = zSpawn(ZTYPE.walker, Z.x[i] + j - 1, Z.z[i] + 1.3);
      if (c >= 0) Z.state[c] = ZSTATE.dying;
    }
  }
  zIndex();
}

export function placeExhibits(): void {
  zClear();
  uClear();
  for (const item of EXHIBITS) spawn(item);
  landmarks();
  zIndex();
}
