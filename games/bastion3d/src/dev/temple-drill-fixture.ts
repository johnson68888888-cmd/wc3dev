// Accelerated orders in the four real temples, including a held exit and a cancelled job.
import { freshHorde, type Horde } from '../ai/faction-state.ts';
import { industryStep, standCell } from '../ai/horde-orders.ts';
import { HORDE_F } from '../ai/horde-state.ts';
import { type Building, placeBuilding } from '../buildings/buildings.ts';
import { BRANCHES } from '../data/horde-industry.ts';
import { HOST } from '../data/legion.ts';
import { releaseBoss } from '../legion/birth.ts';
import { G } from '../sim/game-state.ts';
import { uClear, uSpawn } from '../units/units.ts';
import { cellX, cellZ } from '../world/grid.ts';
import { Z, zClear, zIndex, zRowOf } from '../zombies/zombies.ts';
import { type Drill, SPOT } from './drill-fixture.ts';

const rounds = [
  { name: '完整培育', seconds: 27 },
  { name: '出场', seconds: 12 },
  { name: '堵门等待', seconds: 18 },
  { name: '取消培育', seconds: 11 },
  { name: '出场遇敌', seconds: 12 },
];
/** Seconds of a whole order here, and into the round until it is complete. */
const JOB = 13;
const DUE = [JOB, 5.6, 5.6, 11, 5.6];
const BLOCKED = 6;
const HELD = 2;
const CANCELLED = 3;
const MET = 4;
export function templeDrills(): Drill[] {
  return BRANCHES.map(({ temple }, j) => {
    const unit = HOST.find((u) => u.site === temple);
    if (!unit) throw Error(temple);
    let site: Building;
    let h = freshHorde(false);
    let serial = 0;
    let k = 0;
    let start = 0;
    return {
      name: `${unit.name}·培育`,
      shelf: '培育出场',
      moves: rounds,
      view: [unit.id === 'F06' ? 21 : 19, 2.9, 3.69, 0.27, 0],
      enter() {
        site = placeBuilding(temple, SPOT.x, SPOT.z + 6, true, HORDE_F);
        site.seen = true;
      },
      play(choice) {
        k = choice;
        zClear();
        uClear();
        zIndex();
        h = freshHorde(false);
        G.factions[HORDE_F].horde = h;
        start = G.time;
        if (k === MET) ambush(site);
        const end = start + DUE[k];
        h.industry.jobs.push({ site: site.id, product: temple, serial: ++serial, start: end - JOB, end, retry: 0 });
      },
      step: () => advance({ h, k, j, site, elapsed: G.time - start }),
    };
  });
}

interface Round {
  h: Horde;
  k: number;
  j: number;
  site: Building;
  elapsed: number;
}
function advance({ h, k, j, site, elapsed }: Round) {
  const job = h.industry.jobs[0];
  if (!job) return;
  if (k === CANCELLED && elapsed >= 8) h.industry.jobs.length = 0;
  else if (k === HELD && G.time >= job.end && G.time < job.end + BLOCKED) job.retry = job.end + BLOCKED;
  else if (G.time >= job.end) complete(h, j, job.serial, site);
  // with the squad at its door it goes straight to work, as in the last assault
  if (k === MET) for (const s of h.sq) s.hold = false;
}

/** A squad within reach of the spot where the boss comes to rest. */
function ambush(site: Building) {
  const c = standCell(site);
  const men = [-2.4, -0.8, 0.8, 2.4].map((dx) => uSpawn('guardsman', cellX(c) + dx, cellZ(c) - 5));
  for (const s of men) {
    s.ai = false;
    s.yaw = s.pyaw = 0;
  }
}

function complete(h: Horde, j: number, serial: number, site: Building) {
  h.full = true;
  industryStep(0);
  h.full = false;
  if (!h.industry.live[j]) return;
  const row = zRowOf(h.industry.live[j], -1);
  if (row < 0) return;
  zIndex();
  // The drill advances orders after the frame's event dispatch.
  releaseBoss(Z.x[row], Z.id[row], Z.z[row], serial, site.id);
}
