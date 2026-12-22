// Accelerated orders in the four real temples, including a held exit and a cancelled job.
import { freshHorde } from '../ai/faction-state.ts';
import { industryStep } from '../ai/horde-orders.ts';
import { HORDE_F } from '../ai/horde-state.ts';
import { type Building, placeBuilding } from '../buildings/buildings.ts';
import { BRANCHES } from '../data/horde-industry.ts';
import { HOST } from '../data/legion.ts';
import { releaseBoss } from '../legion/birth.ts';
import { G } from '../sim/game-state.ts';
import { Z, zClear, zIndex, zRowOf } from '../zombies/zombies.ts';
import { type Drill, SPOT } from './drill-fixture.ts';

const rounds = [
  { name: '完整培育', seconds: 12 },
  { name: '出场', seconds: 5.8 },
  { name: '堵门等待', seconds: 9 },
  { name: '取消培育', seconds: 6 },
];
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
      moves: rounds,
      view: [unit.id === 'F06' ? 23 : 17, unit.id === 'F06' ? 3.6 : 3.1, 3.69, 0.3, 0],
      enter() {
        site = placeBuilding(temple, SPOT.x, SPOT.z + 1.5, true, HORDE_F);
        site.seen = true;
      },
      play(choice) {
        k = choice;
        zClear();
        zIndex();
        h = freshHorde(false);
        G.factions[HORDE_F].horde = h;
        start = G.time;
        const end = start + (k === 0 ? 8 : k === 3 ? 5 : 1.8);
        h.industry.jobs.push({ site: site.id, product: temple, serial: ++serial, start: end - 8, end, retry: 0 });
      },
      step() {
        const job = h.industry.jobs[0];
        if (!job) return;
        if (k === 3 && G.time - start >= 3.6) {
          h.industry.jobs.length = 0;
          return;
        }
        if (G.time < job.end) return;
        if (k === 2 && G.time - start < 5) {
          job.retry = start + 5;
          return;
        }
        complete(h, j, job.serial, site);
      },
    };
  });
}

function complete(h: ReturnType<typeof freshHorde>, j: number, serial: number, site: Building) {
  h.full = true;
  industryStep(0);
  h.full = false;
  if (!h.industry.live[j]) return;
  const row = zRowOf(h.industry.live[j], -1);
  if (row < 0) return;
  Z.yaw[row] = Z.pyaw[row] = Math.PI;
  zIndex();
  // The drill advances orders after the frame's event dispatch.
  releaseBoss(Z.x[row], Z.id[row], Z.z[row], serial, site.id);
}
