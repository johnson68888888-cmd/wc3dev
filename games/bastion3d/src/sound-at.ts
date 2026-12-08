// World sounds placed by the camera: gain by distance from its look-at point, pan by screen side (UI uses `Snd`).
import type { Surface } from '@wc3dev/sfx';
import { CAM } from './camera.ts';
import { EVENT_PICK } from './data/event-fx.ts';
import { SOUND_SPATIAL } from './data/view.ts';
import { Snd } from './sound.ts';
import { soundReach } from './sound-block.ts';
import { spotAt } from './spot.ts';

/** Plays what `play` starts (Snd calls) as if it came from ground point (x, z). */
function sndAt(x: number, z: number, play: () => void): void {
  const dx = x - CAM.tx;
  const dz = z - CAM.tz;
  // reach only shrinks the range: past the plain range the sound is silent, skip the occlusion samples
  if (dx * dx + dz * dz >= SOUND_SPATIAL.range * SOUND_SPATIAL.range) return;
  Snd.at(spotAt(x, z, CAM.tx, CAM.tz, CAM.yaw, SOUND_SPATIAL.range * soundReach(x, z, CAM.tx, CAM.tz)), play);
}

// Per-event sounds below hand `Snd.at` a module-level function (arguments in module vars), so no closure per event.
let twangVol = 0;
let stepSurface: Surface = 'dirt';
let stepVol = 0;
let thumpVol = 0;

function groan(): void {
  Snd.groan();
}
function twang(): void {
  Snd.twang(twangVol);
}
function step(): void {
  Snd.step(stepSurface, stepVol);
}
function thump(): void {
  Snd.thump(thumpVol);
}
function crash(): void {
  Snd.crash();
}
function slam(): void {
  Snd.slam();
}

export function groanAt(x: number, z: number): void {
  sndAt(x, z, groan);
}

/** Bow twang of a bolt of `scale`: loud for big bolts. */
export function twangAt(x: number, z: number, scale: number): void {
  twangVol = scale > EVENT_PICK.twang.bigScale ? EVENT_PICK.twang.big : EVENT_PICK.twang.small;
  sndAt(x, z, twang);
}

export function stepAt(x: number, z: number, surface: Surface, v: number): void {
  stepSurface = surface;
  stepVol = v;
  sndAt(x, z, step);
}

export function thumpAt(x: number, z: number, v: number): void {
  thumpVol = v;
  sndAt(x, z, thump);
}

export function crashAt(x: number, z: number): void {
  sndAt(x, z, crash);
}

export function slamAt(x: number, z: number): void {
  sndAt(x, z, slam);
}
