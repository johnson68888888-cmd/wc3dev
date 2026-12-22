// The sleeping guards before a landmark of the sunken court (data/court-wild.ts COURT_POSTS).
import { COURT_POSTS, COURT_RANK, COURT_STATS, type CourtSite } from '../data/court-wild.ts';
import { ZT, ZTYPE } from '../data/zombies.ts';
import { CAMP_F } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { enrol } from '../tide/wild.ts';
import { fDist, nearestFree } from '../world/flow.ts';
import { cellIdx, cellX, cellZ } from '../world/grid.ts';
import { Z, zId, zSpawn } from './zombies.ts';

/** Metres between two guards of one door. */
const APART = 2.6;

/** Returns the camp's row in G.camps, -1 when nobody fits. */
export function placeCourt(cx: number, cz: number, court: CourtSite): number {
  const { crew, tier } = COURT_POSTS[court];
  const home = nearestFree(cellIdx(cx, cz), (c) => Number.isFinite(fDist[c]));
  if (home < 0) return -1;
  const [x, z] = [cellX(home), cellZ(home)];
  const k = G.camps.length;
  const camp: (typeof G.camps)[number] = { x, z, tier, court, left: 0, refilledAt: 0 };
  crew.forEach((id, n) => {
    // the first stands in the middle, the others at its sides and a step ahead
    const side = n ? (n % 2 ? 1 : -1) * APART : 0;
    const cell = n ? nearestFree(cellIdx(x + side, z + 1.2), (c) => Number.isFinite(fDist[c])) : home;
    if (cell < 0) return;
    const i = zSpawn(ZTYPE.fat, cellX(cell), cellZ(cell), false);
    if (i < 0) return;
    const stats = COURT_STATS[id];
    camp.left++;
    Z.rank[i] = COURT_RANK[id];
    Z.camp[i] = k + 1;
    Z.f[i] = CAMP_F;
    Z.hp[i] = Z.mhp[i] = stats.hp;
    Z.sc[i] = (stats.sc * 0.56) / ZT[ZTYPE.fat].hitY;
    Z.yaw[i] = Z.pyaw[i] = 0; // away from the door
    if (id === 'QE') camp.chief = zId(i);
    enrol(i);
  });
  if (!camp.left) return -1;
  G.camps.push(camp);
  return k;
}
