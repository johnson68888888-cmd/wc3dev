// Footstep sounds of the soldiers and the hero on screen near the camera (rules: footsteps.ts).

import { soundField } from '../audio/battle.ts';
import { stepAt } from '../audio/sound-at.ts';
import { MIX } from '../data/battle-sound.ts';
import { FOOTPRINT, FOOTSTEP } from '../data/footstep.ts';
import { UNIT_SOUNDS } from '../data/unit-sound.ts';
import { fxDust, R } from '../fx/particles.ts';
import { CAM } from '../render/camera.ts';
import { MAP } from '../world/grid.ts';
import { splatAt } from '../world/splat.ts';
import { stampPrint } from './footprint-view.ts';
import { stepMark, surfaceFor, walkerStep } from './footsteps.ts';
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
  soundField(x, z, UNIT_SOUNDS[s.def.key].step, MIX.step, v);
  const mark = stepMark(surface);
  if (mark === 'print') stampPrint(x, z, s.yaw, !!s.def.hero);
  else if (mark === 'dust') {
    const [n, spd, size] = s.def.hero ? FOOTPRINT.heroDust : FOOTPRINT.dust;
    fxDust(x, z, n, spd, size * (0.8 + R() * 0.4));
  }
}
