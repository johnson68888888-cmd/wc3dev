// Footstep sounds of the soldiers and the hero on screen near the camera (rules: footsteps.ts).
import { CAM } from './camera.ts';
import { FOOTSTEP } from './data/footstep.ts';
import { surfaceFor, walkerStep } from './footsteps.ts';
import { MAP } from './grid.ts';
import { Snd } from './sound.ts';
import { sndAt } from './sound-at.ts';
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
  sndAt(x, z, () => Snd.step(surface, v));
}
