// Footstep sounds of the soldiers and the hero on screen near the camera (rules: footsteps.ts).

import { soundField } from '../audio/battle.ts';
import { Snd } from '../audio/sound.ts';
import { stepAt } from '../audio/sound-at.ts';
import { sky, snowCover } from '../audio/surroundings.ts';
import { MIX } from '../data/battle-sound.ts';
import { FOOTPRINT, FOOTSTEP } from '../data/footstep.ts';
import { isGiant } from '../data/lords.ts';
import { UNIT_SOUNDS } from '../data/unit-sound.ts';
import { fxDust, R } from '../fx/particles.ts';
import { CAM } from '../render/camera.ts';
import { inView } from '../render/in-view.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { G } from '../sim/game-state.ts';
import { MAP } from '../world/grid.ts';
import { splatAt } from '../world/splat.ts';
import { inSight } from '../world/vision.ts';
import { stampPrint } from './footprint-view.ts';
import { stepMark, surfaceFor, walkerStep } from './footsteps.ts';
import type { Soldier } from './units.ts';

let left = 0;

/** Start of a display frame: the per-frame step budget. */
export function footstepsFrame(): void {
  left = FOOTSTEP.cap;
}

function due(s: Soldier, x: number, z: number): boolean {
  if (!walkerStep(s.slot, s.id, x, z) || left <= 0) return false;
  const dx = x - CAM.tx;
  const dz = z - CAM.tz;
  return dx * dx + dz * dz <= FOOTSTEP.range * FOOTSTEP.range && inSight(x, z);
}

function ground(x: number, z: number, v: number) {
  const surface = surfaceFor(MAP.biome, sky(), splatAt(x, z, 2), G.wet, snowCover());
  stepAt(x, z, surface, v);
  return surface;
}

/** Guests and lords draw their own particles. Use the same stride and voice budgets as the formation. */
export function hireStep(s: Soldier, x: number, z: number): void {
  if (!Snd.on || !s.alive || !inView(x, z, FOOTSTEP.margin) || !due(s, x, z) || s.mode !== ANIM.move) return;
  left--;
  const key = UNIT_SOUNDS[s.def.key].step;
  const heavy = isGiant(s.def.key);
  const v = FOOTSTEP.vol * (heavy ? FOOTSTEP.heavy : 1);
  if (!key.startsWith('glide-')) ground(x, z, v);
  soundField(x, z, key, heavy ? MIX.tread : MIX.step, v);
}

/** Soldier on screen, including the surface he leaves a print on. */
export function footstep(s: Soldier, x: number, z: number, lift: number): void {
  if (!due(s, x, z) || lift) return;
  left--;
  const v = FOOTSTEP.vol * (s.def.hero ? FOOTSTEP.heavy : 1);
  const surface = ground(x, z, v);
  soundField(x, z, UNIT_SOUNDS[s.def.key].step, MIX.step, v);
  const mark = stepMark(surface);
  if (mark === 'print') stampPrint(x, z, s.yaw, !!s.def.hero);
  else if (mark === 'dust') {
    const [n, spd, size] = s.def.hero ? FOOTPRINT.heroDust : FOOTPRINT.dust;
    fxDust(x, z, n, spd, size * (0.8 + R() * 0.4));
  }
}
