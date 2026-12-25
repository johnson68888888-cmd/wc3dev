// The parades of the two armies on their lab pages: everybody in his row, asleep on his feet, with what they built
// behind.
import { freshHorde } from '../ai/faction-state.ts';
import { horde } from '../ai/horde-state.ts';
import { BLD, type Building, bDestroy, placeBuilding } from '../buildings/buildings.ts';
import { setLevel } from '../buildings/upgrade.ts';
import { BDEF } from '../data/buildings.ts';
import { FACTION } from '../data/factions.ts';
import { HELPERS, type Helper } from '../data/horde-industry.ts';
import { factoryKey } from '../data/horde-sites.ts';
import { HOST } from '../data/legion.ts';
import type { Camp, Paraded, ParadeRow } from '../data/parade.ts';
import { ZRANK, ZTYPE } from '../data/zombies.ts';
import { enlist } from '../legion/wave.ts';
import { G } from '../sim/game-state.ts';
import type { BuildingId } from '../sim/ids.ts';
import { uClear, uSpawn } from '../units/units.ts';
import { cellIdx } from '../world/grid.ts';
import { spawnFather } from '../zombies/father.ts';
import { makeWitch } from '../zombies/witch.ts';
import { makeElite } from '../zombies/zombie-power.ts';
import { Z, ZSTATE, zClear, zId, zIndex, zSpawn } from '../zombies/zombies.ts';
import type { Drill } from './drill-fixture.ts';

/** Heroes and whoever leads stand alone, common soldiers three to a squad. */
const SQUAD = [
  [0, 0.7],
  [-1.1, -0.6],
  [1.1, -0.6],
] as const;
const TOUGH = 1e6;

function common(p: Extract<Paraded, { enemy: string }>, x: number, z: number, awake: boolean): number {
  if (p.rank === 'father') {
    const row = spawnFather(x, z);
    if (awake) Z.state[row] = ZSTATE.active;
    return row;
  }
  const row = zSpawn(ZTYPE[p.enemy], x, z, awake);
  if (p.enemy === 'boss') G.bossId = zId(row);
  if (p.rank === 'witch') makeWitch(row);
  else if (p.rank) {
    Z.rank[row] = ZRANK[p.rank];
    makeElite(row, ZRANK[p.rank]);
  }
  return row;
}
function fighter(id: string, x: number, z: number, awake: boolean): number {
  const slot = HOST.findIndex((h) => h.id === id) + 1;
  const row = zSpawn(HOST[slot - 1].height >= 3 ? ZTYPE.fat : ZTYPE.walker, x, z, awake);
  enlist(row, slot);
  return row;
}
function hand(job: Helper, x: number, z: number): number {
  const row = zSpawn(HELPERS[job].type, x, z, true);
  const helpers = horde()?.industry.helpers;
  const home = -1 as BuildingId;
  helpers?.push({ id: zId(row), job, home, goal: cellIdx(x, z), loaded: false, path: [], index: 0 });
  Z.duty[row] = helpers?.length ?? 0;
  return row;
}
/** One of the horde at (x, z), awake or asleep; its row. */
export function rise(p: Paraded, x: number, z: number, awake: boolean): number {
  let row = -1;
  if ('host' in p) row = fighter(p.host, x, z, awake);
  else if ('enemy' in p) row = common(p, x, z, awake);
  else if ('helper' in p) row = hand(p.helper, x, z);
  Z.hp[row] = Z.mhp[row] = TOUGH;
  return row;
}
function squad(p: Paraded): readonly (readonly [number, number])[] {
  const many = 'enemy' in p ? !p.rank && p.enemy !== 'boss' : 'unit' in p && p.z < -8;
  return many ? SQUAD : [[0, 0]];
}
/** The building itself, not the legion's outpost a common site turns into in a match. */
export function alone(b: Building): void {
  if (!factoryKey(b.def.key)) b.host = undefined;
  b.seen = true;
}
function place(p: Paraded): void {
  const { x, z } = p;
  if ('building' in p) {
    // a wall by itself is one post: five make a wall
    const one = p.building === 'wall' || p.building === 'swall' || p.building === 'D01';
    for (const dx of one ? [-2, -1, 0, 1, 2] : [0]) {
      const b = placeBuilding(p.building, x + dx, z, true);
      alone(b);
      if (p.level) setLevel(b, p.level);
    }
    return;
  }
  for (const [dx, dz] of squad(p)) {
    if ('unit' in p) {
      const s = uSpawn(p.unit, x + dx, z + dz);
      s.ai = false;
      s.yaw = s.pyaw = 0;
    } else {
      const row = rise(p, x + dx, z + dz, false);
      Z.yaw[row] = Z.pyaw[row] = 0;
    }
  }
}
function razeAll(): void {
  for (const b of BLD) if (b?.alive) bDestroy(b, true);
}
/** Sleepers a drum or a shot has woken lie down again where they stood. */
function muster(zones: readonly ParadeRow[]): void {
  razeAll();
  zClear();
  uClear();
  G.factions[FACTION.horde].horde = freshHorde(false);
  for (const zone of zones) for (const p of zone.posts) place(p);
  zIndex();
}

const parade = (name: string, zones: readonly ParadeRow[], shot: Camp['view']): Drill => {
  const [x, z, rise, r, pitch] = shot;
  return {
    name,
    moves: [{ name: '', seconds: Number.POSITIVE_INFINITY }],
    view: [r, rise, 0, pitch, 0],
    plain: { x, z },
    posts: zones.flatMap((zone) => zone.posts),
    zones: zones.length > 1 ? zones : undefined,
    enter() {},
    play: () => muster(zones),
  };
};
/** The whole camp on its shelf 全景. */
export const campParade = (camp: Camp): Drill => parade('全景', camp.zones, camp.view);
/** Its row fills the picture beside the menu, however long it is. */
export function zoneParade(zone: ParadeRow): Drill {
  const [, z, high, r, pitch] = zone.view;
  const ends = zone.posts.map((p) => Math.abs(p.x) + ('building' in p ? BDEF[p.building].w / 2 : 1.5));
  const wide = 2 * Math.max(...ends);
  return parade('陈列', [zone], [-0.04 * wide, z, high, Math.max(r * 0.6, wide * 0.95 + 3), pitch]);
}
