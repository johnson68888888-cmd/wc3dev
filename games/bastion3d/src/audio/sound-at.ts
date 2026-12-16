// World sounds placed by the camera: gain by distance from its look-at point, pan by screen side (UI uses `Snd`).
import type { Spot, Surface } from '@wc3dev/sfx';
import { EVENT_PICK } from '../data/event-fx.ts';
import { delayFor } from '../data/sound-delay.ts';
import { SOUND_SPATIAL } from '../data/view.ts';
import { CAM } from '../render/camera.ts';
import { G } from '../sim/game-state.ts';
import { Snd } from './sound.ts';
import { soundReach } from './sound-block.ts';
import { spotAt } from './spot.ts';

let vol = 0;
let surface: Surface = 'dirt';

function fire(spot: Spot, play: () => void, v: number, s: Surface): void {
  vol = v;
  surface = s;
  Snd.at(spot, play);
}

/** A delayed sound emitted at step `emitStep` is void once the clock is behind it (restart / load rewound it). */
export function stale(emitStep: number, nowStep: number): boolean {
  return emitStep > nowStep;
}

function fireLate(spot: Spot, play: () => void, v: number, s: Surface, emitStep: number): void {
  if (!stale(emitStep, G.step)) fire(spot, play, v, s);
}

/** Plays what `play` starts (Snd calls) as if it came from ground point (x, z), `delayFor(distance)` seconds later. */
function sndAt(x: number, z: number, play: () => void, v = 0, s: Surface = 'dirt'): void {
  const dx = x - CAM.tx;
  const dz = z - CAM.tz;
  const d2 = dx * dx + dz * dz;
  // reach only shrinks the range: past the plain range the sound is silent, skip the occlusion samples
  if (d2 >= SOUND_SPATIAL.range * SOUND_SPATIAL.range) return;
  const delay = delayFor(Math.sqrt(d2));
  const spot = spotAt(x, z, CAM.tx, CAM.tz, CAM.yaw, SOUND_SPATIAL.range * soundReach(x, z, CAM.tx, CAM.tz));
  if (delay === 0) fire(spot, play, v, s);
  else setTimeout(fireLate, delay * 1000, spot, play, v, s, G.step);
}

// Per-event sounds below hand `Snd.at` a module-level function (arguments in module vars), so no closure per event;
// a delayed one carries its arguments through setTimeout.
function groan(): void {
  Snd.groan();
}
function crack(): void {
  Snd.crack();
}
export function crackAt(x: number, z: number): void {
  sndAt(x, z, crack);
}
function twang(): void {
  Snd.twang(vol);
}
function step(): void {
  Snd.step(surface, vol);
}
function thump(): void {
  Snd.thump(vol);
}
function crash(): void {
  Snd.crash();
}
function tickClock(): void {
  Snd.tickClock();
}
export function clockAt(x: number, z: number): void {
  sndAt(x, z, tickClock);
}
function bell(): void {
  Snd.slam(true);
}
export function bellAt(x: number, z: number): void {
  sndAt(x, z, bell);
}
function slam(): void {
  Snd.slam();
}

export function groanAt(x: number, z: number): void {
  sndAt(x, z, groan);
}

/** Bow twang of a bolt of `scale`: loud for big bolts. */
export function twangAt(x: number, z: number, scale: number): void {
  sndAt(x, z, twang, scale > EVENT_PICK.twang.bigScale ? EVENT_PICK.twang.big : EVENT_PICK.twang.small);
}

export function stepAt(x: number, z: number, s: Surface, v: number): void {
  sndAt(x, z, step, v, s);
}

export function thumpAt(x: number, z: number, v: number): void {
  sndAt(x, z, thump, v);
}

export function crashAt(x: number, z: number): void {
  sndAt(x, z, crash);
}

export function slamAt(x: number, z: number): void {
  sndAt(x, z, slam);
}
