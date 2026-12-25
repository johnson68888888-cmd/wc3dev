// The sleeping guards before a great neutral hall (data/hall-posts.ts HALL_POSTS).
import { GUARD_RANK, GUARD_STATS, type GuardId, HALL_POSTS, type HallSite } from '../data/hall-posts.ts';
import { lordOf } from '../data/lords.ts';
import type { Quarter } from '../data/map-layer.ts';
import { ZT, ZTYPE } from '../data/zombies.ts';
import { quarterTurn } from '../scenario/site-ground.ts';
import { CAMP_F } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { GUEST } from '../units/guest.ts';
import { fDist, nearestFree } from '../world/flow.ts';
import { cellIdx, cellX, cellZ } from '../world/grid.ts';
import { Z, zId, zSpawn } from './zombies.ts';

/** Metres between two guards of one door: at least `mid` from middle to middle and `hide` between their hides. */
const APART = { mid: 2.6, hide: 0.9 } as const;

/** Scale of the row a guard lives in: it is picked and hit at his own height. */
export const scaleOf = (id: GuardId): number => (GUARD_STATS[id].sc * 0.56) / ZT[ZTYPE.fat].hitY;
/** Returns the camp's row in G.camps, -1 when nobody fits. */
export function placeHall(cx: number, cz: number, hall: HallSite, turn?: Quarter): number {
  const { crew, tier } = HALL_POSTS[hall];
  const home = nearestFree(cellIdx(cx, cz), (c) => Number.isFinite(fDist[c]));
  if (home < 0) return -1;
  const [x, z] = [cellX(home), cellZ(home)];
  const k = G.camps.length;
  const camp: (typeof G.camps)[number] = { x, z, tier, hall, left: 0, refilledAt: 0 };
  crew.forEach((id, n) => {
    // the first stands in the middle, the others at its sides and a step ahead
    const room = Math.max(APART.mid, GUARD_STATS[crew[0]].body + GUARD_STATS[id].body + APART.hide);
    const side = n ? (n % 2 ? 1 : -1) * room : 0;
    const [sx, sz] = quarterTurn(side, 1.2, turn);
    const cell = n ? nearestFree(cellIdx(x + sx, z + sz), (c) => Number.isFinite(fDist[c])) : home;
    if (cell < 0) return;
    const i = zSpawn(ZTYPE.fat, cellX(cell), cellZ(cell), false);
    if (i < 0) return;
    camp.left++;
    Z.rank[i] = GUARD_RANK[id];
    Z.camp[i] = k + 1;
    Z.f[i] = CAMP_F;
    Z.hp[i] = Z.mhp[i] = GUARD_STATS[id].hp;
    Z.sc[i] = scaleOf(id);
    Z.yaw[i] = Z.pyaw[i] = ((turn ?? 0) * Math.PI) / 2; // away from the door
    if (lordOf(Z.rank[i])) camp.chief = zId(i);
    GUEST.rules.enrol(i);
  });
  if (!camp.left) return -1;
  G.camps.push(camp);
  return k;
}
