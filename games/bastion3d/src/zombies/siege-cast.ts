// Share the chosen wall face between combat, the attack pose and the impact. No per-frame search in the view.
import { BLD, type Building } from '../buildings/buildings.ts';
import { canHit } from '../sim/faction.ts';
import { edgeDist } from '../units/foe-target.ts';
import { SOL } from '../units/units.ts';
import { losFree } from '../world/flow.ts';
import { clearLine } from '../world/vision.ts';
import { Z } from './zombies.ts';

export function siegeMark(i: number): Building | undefined {
  return Z.tgt[i] < -1 ? BLD[-2 - Z.tgt[i]] : undefined;
}
export function faceX(i: number, b: Building): number {
  const h = b.def.w / 2;
  return Math.max(b.x - h, Math.min(Z.x[i], b.x + h));
}
export function faceZ(i: number, b: Building): number {
  const h = (b.def.depth ?? b.def.w) / 2;
  return Math.max(b.z - h, Math.min(Z.z[i], b.z + h));
}
export function inCast(i: number, b: Building, range: number): boolean {
  return (
    b.alive &&
    canHit(Z.f[i], b.f) &&
    edgeDist(b, Z.x[i], Z.z[i]) <= range &&
    clearLine(Z.x[i], Z.z[i], faceX(i, b), faceZ(i, b), b.id)
  );
}

// Only the few spellcasters scan structures on their existing think tick. Never chase through a blocking wall.
export function castTarget(i: number, slot: number, range: number): number {
  const x = Z.x[i];
  const z = Z.z[i];
  const s = SOL[slot];
  if (s?.alive && (s.x - x) ** 2 + (s.z - z) ** 2 < range * range && losFree(x, z, s.x, s.z, Z.f[i])) return slot;
  const current = siegeMark(i);
  if (current && inCast(i, current, range)) return Z.tgt[i];
  let best = slot;
  let d = range;
  for (const b of BLD) {
    if (Math.abs(b.x - x) > d + b.def.w / 2 || Math.abs(b.z - z) > d + (b.def.depth ?? b.def.w) / 2) continue;
    if (!inCast(i, b, d)) continue;
    best = -2 - b.id;
    d = edgeDist(b, x, z);
  }
  return best;
}
