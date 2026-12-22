// Two batteries bracket each gate. Other plots can fall back to those sites only during the overflow sweep.
import { CITY as C } from '../data/ai.ts';
import { BDEF, type BuildingDef } from '../data/buildings.ts';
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
