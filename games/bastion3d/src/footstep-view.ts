// Footstep sounds of the soldiers and the hero on screen near the camera (rules: footsteps.ts).
import { CAM } from './camera.ts';
import { FOOTPRINT, FOOTSTEP } from './data/footstep.ts';
import { stampPrint } from './footprint-view.ts';
import { stepMark, surfaceFor, walkerStep } from './footsteps.ts';
import { MAP } from './grid.ts';
import { fxDust, R } from './particles.ts';
import { stepAt } from './sound-at.ts';
import { splatAt } from './splat.ts';
import type { Soldier } from './units.ts';

let left = 0;

/** Start of a display frame: the per-frame step budget. */
export function footstepsFrame(): void {
  left = FOOTSTEP.cap;
}

/** Soldier `s` drawn at (x, z) this frame (only called while on screen): plays its step when one is due. */
export function footstep(s: Soldier, x: number, z: number): void {
  if (!walkerStep(s.slot, s.id, x, z) || left <= 0) return;
  const dx = x - CAM.tx;
  const dz = z - CAM.tz;
  if (dx * dx + dz * dz > FOOTSTEP.range * FOOTSTEP.range) return;
  left--;
  const surface = surfaceFor(MAP.biome, MAP.weather, splatAt(x, z, 2));
  const v = FOOTSTEP.vol * (s.def.hero ? FOOTSTEP.heavy : 1);
  stepAt(x, z, surface, v);
  const mark = stepMark(surface);
  if (mark === 'print') stampPrint(x, z, s.yaw, !!s.def.hero);
  else if (mark === 'dust') {
    const [n, spd, size] = s.def.hero ? FOOTPRINT.heroDust : FOOTPRINT.dust;
    fxDust(x, z, n, spd, size * (0.8 + R() * 0.4));
  }
}
