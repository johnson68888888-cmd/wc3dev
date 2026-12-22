// Two batteries bracket each gate. Other plots can fall back to those sites only during the overflow sweep.

import { DIRS4 } from '@wc3dev/rts/sim';
import { CITY as C } from '../data/ai.ts';
import { BLD_RULES } from '../data/building-rules.ts';
import { BDEF, type BuildingDef } from '../data/buildings.ts';
import { DISTRICT as D } from '../data/district.ts';
import { BASE_SIZE } from '../data/map.ts';
import { N } from '../world/grid.ts';
import { playerDeputy } from './control-state.ts';
// On smaller maps the next wave reaches the gates sooner. Leave extra timber for repairs and studies.
export const expansionStock = (): number => (playerDeputy().army && N <= BASE_SIZE ? C.compactBuffer : C.outerBuffer);
// Four-cell lots fit a house and an alley. Keep the annulus between walls clear at the gate cheeks.
export function plotScore(def: BuildingDef, dx: number, dz: number): number {
  const depth = Math.max(dx, dz);
  const flank = Math.min(dx, dz);
  const outer = depth > C.front;
  const aligned = Math.abs(depth - (outer ? C.outer - C.gateSetback : C.front - C.gateSetback)) < def.w / 2 + 1;
  if (aligned && Math.abs(flank - C.gateFlank) < def.w / 2 + 1) return -C.crossfire * 2;
  const plot = outer ? C.outer - C.gateSetback : C.economyRing[0];
  return Math.abs(depth - plot) < 1 && Math.abs(flank % C.plot) < 1 ? C.parcel : 0;
}
export function reservedBattery(radius: number, side: number, w: number): boolean {
  const pad = (w + BDEF.tower.w) / 2;
  return (
    Math.abs(side - C.gateFlank) < pad && [C.front, C.outer].some((r) => Math.abs(radius - r + C.gateSetback) < pad)
  );
}

const halls: readonly string[] = D.halls;
/** A hall the keep makes room for (L4, facing a colony). */
const keepsHall = (key: string): boolean => !!playerDeputy().army && halls.includes(key);
/** The two northern corners of the keep wait for the altar and the barracks, whose doors open south: nothing else
 *  stands there, and no gun in front of the door. */
function takesHallPlot(def: BuildingDef, x: number, z: number): boolean {
  if (!playerDeputy().army || def.trains || def.wall) return false;
  const hall = BDEF.barracks.w / 2;
  const door = hall - D.keep + BLD_RULES.doorOut;
  const over = (d: number, pad: number) => Math.abs(d) < def.w / 2 + pad;
  const beside = Math.abs(x) - D.keep;
  return (over(beside, hall) && over(z + D.keep, hall)) || (over(beside, 1) && over(z - door, 1));
}
/** Whether a building at (x, z) from the command centre spoils the inner keep. Homes on flat ground and halls anywhere
 *  leave a lane along the inside of the curtain, and a training door (south side) stays clear of it, or the ring could
 *  never close. */
export function blocksKeep(def: BuildingDef, x: number, z: number, flat: boolean): boolean {
  if (takesHallPlot(def, x, z)) return true;
  const radius = Math.max(Math.abs(x), Math.abs(z));
  if (radius >= C.front || !(def.key === 'house' ? flat : keepsHall(def.key))) return false;
  const door = def.trains ? z + def.w / 2 + BLD_RULES.doorOut + 1 : 0;
  return Math.max(radius + def.w / 2, door) > C.front - 1;
}
/** The first group of candidates for a hall is the keep's corners. Nearer sites score higher, so a free one wins. */
function lotOf(def: BuildingDef, phase: number, group: number, sweep: boolean, crossfire: boolean) {
  return crossfire && !group && keepsHall(def.key) ? [D.keep, D.keep] : housePlot(def, phase + group, sweep);
}
function housePlot(def: BuildingDef, slot: number, sweep: boolean) {
  if (def.key !== 'house' || !playerDeputy().army) return;
  if (!sweep) return C.lots[slot % C.lots.length];
  const depth = D.depth[slot % D.depth.length];
  const width = depth - C.gap + 1;
  return [depth, C.gap + ((Math.floor(slot / D.depth.length) + D.stride * slot) % width)];
}
const firstRing = C.economyRing[0];
const ringCount = C.economyRing[C.economyRing.length - 1] - firstRing + 1;

function rings(def: BuildingDef, opening: boolean): readonly number[] {
  if (def.range) return C.towerRing;
  if (opening) return C.millRing;
  return def.water || def.key === 'saw' ? C.resourceRing : C.economyRing;
}

const towerPair = (def: BuildingDef, group: number, crossfire: boolean) =>
  def.key === 'tower' && group === 0 && crossfire;
export function plotPoint(
  hx: number,
  hz: number,
  crossfire: boolean,
  def: BuildingDef,
  i: number,
  phase: number,
  sweep: boolean,
  opening: boolean,
): { x: number; z: number } {
  const side = i % 4;
  const pair = (i >> 2) % 2 === 0 ? 1 : -1;
  const group = Math.floor(i / C.sector);
  const ring = rings(def, opening);
  const first = towerPair(def, group, crossfire);
  const d = sweep
    ? firstRing + ((phase + group) % ringCount)
    : def.wall
      ? C.front
      : first
        ? C.front - C.gateSetback
        : ring[(phase + group) % ring.length];
  const k = Math.floor(phase / ring.length) + group;
  const lateral = def.wall
    ? Math.ceil(C.gap / 2) + ((group + phase) % C.wallLength)
    : first
      ? C.gateFlank
      : C.offsets[k % C.offsets.length];
  const along =
    (opening
      ? (C.offsets[0] + Math.floor(phase / ring.length) * C.millStride + group * C.millSpread) % d
      : sweep
        ? (Math.floor(phase / ringCount) + group) % d
        : Math.min(lateral, d - 1)) * pair;
  const dir = DIRS4[side];
  const plot = lotOf(def, phase, group, sweep, crossfire);
  const u = plot?.[0] ?? d;
  const v = plot ? plot[1] * pair : along;
  const x = hx + dir[0] * u + dir[1] * v;
  const z = hz + dir[1] * u - dir[0] * v;
  return { x, z };
}
