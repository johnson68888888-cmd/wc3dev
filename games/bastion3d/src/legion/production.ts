// Read-only binding for visible production props. Rebuild the pose from the job on reveal or load.
import { doorCell, worksAt } from '../ai/horde-orders.ts';
import type { Building } from '../buildings/buildings.ts';
import { inspectable } from '../buildings/scout.ts';
import { BRANCHES } from '../data/horde-industry.ts';
import { FACTORIES, factoryKey } from '../data/horde-sites.ts';
import { G } from '../sim/game-state.ts';
import { cellX, cellZ } from '../world/grid.ts';

export function productionPose(b: Building): ReturnType<typeof readPose> {
  return readPose(b);
}
function readPose(b: Building) {
  if (!inspectable(b)) return;
  const job = worksAt(b.id);
  const assetId = b.def.key;
  const exitCell = doorCell(b);
  const attachmentId = job ? BRANCHES.find((o) => o.temple === job.product)?.prop : undefined;
  const product = job?.product;
  return {
    buildingId: b.id,
    assetId,
    exitCell,
    attachmentId,
    facing: Math.atan2(cellZ(exitCell) - b.z, cellX(exitCell) - b.x),
    jobId: job?.serial,
    productId: product && factoryKey(product) ? FACTORIES[product].product : product,
    state: !b.alive ? 'destroyed' : !b.done ? 'construction' : !job ? 'idle' : job.retry ? 'blocked' : 'working',
    progress: job ? Math.max(0, Math.min(1, (G.time - job.start) / (job.end - job.start))) : b.prog,
  };
}
