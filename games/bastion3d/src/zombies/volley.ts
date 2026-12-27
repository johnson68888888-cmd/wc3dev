// The broad phase measures to the counting-sort snapshot. Exact range and ray tests use live centres.
// Amortize measuring their separation over consecutive ordinary soldier turns. Never keep it across a
// hero, guest action, index change, row swap, or a different simulation phase.
import { ZT } from '../data/zombies.ts';
import type { crowd as hash, Z as store } from './zombies.ts';

const shift = new Float64Array(1);
let requests = -1;
let copied = false;
let pressure = 0;
let walks = 0;
const DENSE = 1024;
const THRESHOLD = 12;
// Switch only on measured occlusion. A clear field favours searching the nearest cells first.
export function volleyCost(obstacles: number): void {
  if (requests >= 0) pressure = Math.max(0, Math.min(THRESHOLD * 3, pressure + obstacles - 2));
}
/** The copy is invalidated at every change of phase or spatial index. */
export let volleyId = 0;
const AMORTIZE = 8;

export function volleyWindow(allowed: boolean): void {
  if (!allowed) requests = -1;
  else if (requests < 0) {
    pressure = 0;
    walks = 0;
    requests = 0;
    copied = false;
    volleyId++;
  }
}

/** Called at either source of displacement during an ordinary volley: collision or knockback. */
export function volleyMoved(i: number, crowd: typeof hash, Z: typeof store): void {
  if (requests < 0 || i >= crowd.count) return;
  if (requests >= AMORTIZE) shifted(i, crowd, Z);
  if (copied && crowd.sight) {
    crowd.sight.x[i] = Z.x[i];
    crowd.sight.z[i] = Z.z[i];
    crowd.sight.moved(i);
  }
}

/** The broad phase reads current positions but ranks and measures distance at the spatial snapshot. */
export function prepareSight(crowd: typeof hash, Z: typeof store, dying: number): void {
  if (copied || !crowd.sight) return;
  crowd.sight.x.set(Z.x);
  crowd.sight.z.set(Z.z);
  const radius = crowd.sight.radius;
  for (let i = 0; i < crowd.count; i++) radius[i] = Z.state[i] === dying ? -1 : ZT[Z.type[i]].rad;
  crowd.sight.track();
  copied = true;
}

/** A dead body stays in the spatial snapshot until it sinks. It cannot block a nearer selection. */
export function volleyDied(i: number, crowd: typeof hash): void {
  if (requests >= 0 && copied && crowd.sight) crowd.sight.radius[i] = -1;
}

function shifted(i: number, crowd: typeof hash, Z: typeof store): void {
  const dx = Z.x[i] - crowd.qx[i];
  const dz = Z.z[i] - crowd.qz[i];
  shift[0] = Math.max(shift[0], dx * dx + dz * dz);
}

/** Only pay for the walkability layers if enough melee searches share the snapshot. */
export function approachBatch(crowd: typeof hash, Z: typeof store): boolean {
  return requests >= 0 && crowd.count >= DENSE && Z.n >= crowd.count && ++walks >= AMORTIZE * 4;
}

/** Upper bound in metres. Short or untracked batches keep the full search. */
export function volleyMargin(crowd: typeof hash, Z: typeof store): number {
  if (requests < 0 || crowd.count < DENSE || Z.n < crowd.count) return Number.POSITIVE_INFINITY;
  if (pressure < THRESHOLD) {
    if (requests < AMORTIZE - 1) requests++;
    return Number.POSITIVE_INFINITY;
  }
  if (requests < AMORTIZE) {
    if (++requests < AMORTIZE) return Number.POSITIVE_INFINITY;
    shift[0] = 0;
    for (let i = 0; i < crowd.count; i++) shifted(i, crowd, Z);
  }
  return Math.sqrt(shift[0]) + 1e-7;
}
