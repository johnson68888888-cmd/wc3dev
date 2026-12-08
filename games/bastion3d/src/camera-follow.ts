// Camera follow mode: the look-at point eases toward the selection centre until a manual pan, a camera jump or the
// key again (view only; the sim never sees it). Pure: camera.ts feeds it the pose, the target and the pan flag.
import { signal } from '@preact/signals';
import { clamp } from '@wc3dev/core';
import { CAMERA } from './data/view.ts';
import { HALF } from './grid.ts';

/** Follow is on (also drives the HUD badge). */
export const following = signal(false);

export function followToggle(): void {
  following.value = !following.value;
}
export function followEnd(): void {
  following.value = false;
}

/** One frame: eases `cam` toward `target`; ends follow when panning by hand or when nothing is selected. */
export function followStep(
  cam: { tx: number; tz: number },
  target: { x: number; z: number } | null,
  dt: number,
  panning: boolean,
): void {
  if (!following.value) return;
  if (panning || !target) {
    followEnd();
    return;
  }
  const k = 1 - Math.exp(-dt * CAMERA.followEase);
  cam.tx = clamp(cam.tx + (target.x - cam.tx) * k, -HALF, HALF);
  cam.tz = clamp(cam.tz + (target.z - cam.tz) * k, -HALF, HALF);
}

/** Moves the look-at point by (dx, dz) m, kept within the map. */
export function panBy(cam: { tx: number; tz: number }, dx: number, dz: number): void {
  cam.tx = clamp(cam.tx + dx, -HALF, HALF);
  cam.tz = clamp(cam.tz + dz, -HALF, HALF);
}
/** Manual drag / pinch pan: ends follow, then moves the look-at point. */
export function dragPanBy(cam: { tx: number; tz: number }, dx: number, dz: number): void {
  followEnd();
  panBy(cam, dx, dz);
}
