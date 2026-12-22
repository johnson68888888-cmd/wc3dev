// Only sample jobs inside a visible footprint. A report has no reference to the live queue.
import { worksAt } from '../ai/horde-orders.ts';
import { HORDE_F } from '../ai/horde-state.ts';
import { RECON, type Sighting } from '../data/recon.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import type { Building } from './buildings.ts';

const phase = (pct: number) => (pct >= RECON.critical ? 4 : pct >= RECON.half ? 3 : 2);
const notable = (key: string, old?: Sighting) =>
  key.startsWith('F') || (!old && ['hive', 'nest', 'T03', 'R03'].includes(key));
export function recordIntel(b: Building): void {
  if (b.f !== HORDE_F) return;
  const key = b.def.key;
  if (!b.def.lair && key !== 'nest' && !/^[FRT]/.test(key)) return;
  G.siege.intel ??= [];
  const list = G.siege.intel;
  const old = list.find((r) => r.id === b.id);
  const job = key.startsWith('F') ? worksAt(b.id) : undefined;
  const pct = job ? Math.max(0, Math.min(100, Math.floor((100 * (G.time - job.start)) / (job.end - job.start)))) : 0;
  const stage = job ? phase(pct) : Number(b.done);
  const serial = job?.serial ?? 0;
  const changed = !old || old.stage !== stage || old.serial !== serial;
  if (!changed && G.time - old.time < RECON.refresh) return;
  const report: Sighting = { id: b.id, key, x: b.x, z: b.z, time: G.time, serial, stage, pct };
  storeReport(list, old, report);
  if (changed && notable(key, old)) EV.emit(E.sighting, b.x, pct, b.z, stage, b.id);
}
function storeReport(list: Sighting[], old: Sighting | undefined, report: Sighting) {
  if (old) Object.assign(old, report);
  else {
    if (list.length >= RECON.limit) {
      let oldest = 0;
      for (let j = 1; j < list.length; j++) if (list[j].time < list[oldest].time) oldest = j;
      list.splice(oldest, 1);
    }
    list.push(report);
  }
}
