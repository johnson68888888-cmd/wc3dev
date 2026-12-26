// Which body the pointer rests on: its ray against the room each one fills as it stands and turns, never against the
// spot between its feet. A small body keeps a target of PLACE_VIEW.pickPx pixels however far the camera is.
import { type BodyShape, CROWD_SHAPE, HOST_SHAPE, helperShape, rankShape, unitShape } from '../data/body-shape.ts';
import { bodyScale } from '../data/unit-boost.ts';
import { PLACE_VIEW } from '../data/view.ts';
import { helperOf } from '../hud/zombie-name.ts';
import { rayAt } from '../render/camera.ts';
import { camera } from '../render/render.ts';
import { HUMAN } from '../sim/faction.ts';
import { SOL, type Soldier } from '../units/units.ts';
import { groundY } from '../world/heights.ts';
import { zInSight } from '../world/vision.ts';
import { Z, ZSTATE } from '../zombies/zombies.ts';
import { bodyRatio } from './ray-body.ts';
import type { Ray } from './ray-box.ts';

/** Nobody whose feet are farther than this from the ray can be under it, m. */
const FAR2 = 20 ** 2;

/** Half the smallest target, in metres for each metre of distance. */
const least = (): number => (PLACE_VIEW.pickPx * 2 * Math.tan((camera.fov * Math.PI) / 360)) / innerHeight;

/** `bodyRatio` of somebody standing at (x, z), or infinite when the ray passes well clear of him. */
function under(r: Ray, x: number, z: number, yaw: number, shape: BodyShape, k: number, px: number): number {
  const y = groundY(x, z);
  const [dx, dy, dz] = [x - r.x, y - r.y, z - r.z];
  const t = dx * r.dx + dy * r.dy + dz * r.dz;
  if (t <= 0) return Number.POSITIVE_INFINITY;
  const reach = Math.max(shape[0], shape[1], shape[2]) * k + shape[4] * k + px * t;
  if (dx * dx + dy * dy + dz * dz - t * t > reach * reach) return Number.POSITIVE_INFINITY;
  return bodyRatio(r, { x, y, z, yaw, k, shape }, px * t);
}

function shapeOf(i: number): BodyShape | undefined {
  const job = Z.duty[i] ? helperOf(i) : undefined;
  return HOST_SHAPE[Z.host[i]] ?? (job ? helperShape(job) : rankShape(Z.rank[i]));
}
function zombieRatio(r: Ray, i: number, px: number): number {
  if (Z.state[i] === ZSTATE.dying || !zInSight(i)) return Number.POSITIVE_INFINITY;
  const own = shapeOf(i);
  return under(r, Z.x[i], Z.z[i], Z.yaw[i], own ?? CROWD_SHAPE[Z.type[i]], own ? 1 : Z.sc[i], px);
}

/** The living, visible zombie the pointer rests on most squarely: its row, else -1, and how squarely (0..1). */
function zombieUnder(x: number, y: number): { row: number; at: number } {
  const r = rayAt(x, y);
  const px = least();
  let row = -1;
  let at = 1;
  // thousands of rows at every move of the pointer: all but the few beside the ray leave before any call
  for (let i = 0; i < Z.n; i++) {
    const dx = Z.x[i] - r.x;
    const dz = Z.z[i] - r.z;
    const t = dx * r.dx - r.y * r.dy + dz * r.dz;
    if (dx * dx + r.y * r.y + dz * dz - t * t > FAR2) continue;
    const d = zombieRatio(r, i, px);
    if (d < at) [row, at] = [i, d];
  }
  return { row, at };
}
function soldierUnder(x: number, y: number): { s: Soldier | null; at: number } {
  const r = rayAt(x, y);
  const px = least();
  let best: Soldier | null = null;
  let at = 1;
  for (const s of SOL) {
    if (!s.alive || s.f !== HUMAN) continue;
    const d = under(r, s.x, s.z, s.yaw, unitShape(s.def.key), bodyScale(s.def), px);
    if (d < at) [best, at] = [s, d];
  }
  return { s: best, at };
}

export const zombieAt = (x: number, y: number): number => zombieUnder(x, y).row;
export const soldierAt = (x: number, y: number): Soldier | null => soldierUnder(x, y).s;
/** The one body a click means where friend and foe stand together: whichever it rests on more squarely. */
export function bodyAt(x: number, y: number): { s: Soldier | null; row: number } {
  const own = soldierUnder(x, y);
  const foe = zombieUnder(x, y);
  return own.s && own.at <= foe.at ? { s: own.s, row: -1 } : { s: null, row: foe.row };
}
