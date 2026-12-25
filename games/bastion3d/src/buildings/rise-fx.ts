// What a building that its own power draws shows of the player's care for it: dust while it rises, flames on a wreck,
// sparks of the hammers.
import type { Object3D } from 'three/webgpu';
import { BLD_RULES } from '../data/building-rules.ts';
import { BUILDING_FX } from '../data/view.ts';
import { addFlame, type Flame, removeFlame } from '../fire/flames.ts';
import { fxDust, fxSparks, R } from '../fx/particles.ts';
import type { Building } from './buildings.ts';

/** It rises out of the ground as it is built. */
export function riseFx(b: Building, root: Object3D, dt: number, size = 1): void {
  root.scale.y = size * Math.max(0.02, b.prog);
  const d = BUILDING_FX.siteDust;
  if (R() >= dt * d.rate) return;
  const [x, z] = [b.x + (R() - 0.5) * b.def.w, b.z + (R() - 0.5) * (b.def.depth ?? b.def.w)];
  fxDust(x, z, 1, d.spd, d.size);
  fxSparks(x, root.position.y + b.def.h * b.prog, z, 4, 3);
}
/** Returns the flame that burns on it from now on. */
export function wearFx(b: Building, root: Object3D, flame: Flame | undefined, dt: number): Flame | undefined {
  const hurt = b.hp < b.mhp * BLD_RULES.ignite;
  const { x: size } = root.scale;
  let own = flame;
  if (hurt) own ??= addFlame(root, 0, (b.def.h * 0.6) / size, 0, (0.5 + b.def.w * 0.08) / size);
  else if (own) {
    removeFlame(own);
    own = undefined;
  }
  const s = BUILDING_FX.repairSparks;
  if (b.rep <= 0 || R() >= dt * s.rate) return own;
  const a = b.def.w * s.area;
  fxSparks(b.x + (R() - 0.5) * a, root.position.y + b.def.h * R(), b.z + (R() - 0.5) * a, s.n, s.spd);
  return own;
}
