// Where a world sound lands for the listener (the camera's look-at point): pure, no camera / audio imports.
import { type Spot, spatial } from '@wc3dev/sfx';

/** Sound at ground point (x, z) heard from (tx, tz) with the camera at `yaw` (screen-right on the ground is
 *  (cos yaw, -sin yaw), as in camera.ts); gain falls to 0 at `range` m. */
export function spotAt(x: number, z: number, tx: number, tz: number, yaw: number, range: number): Spot {
  const dx = x - tx;
  const dz = z - tz;
  const sy = Math.sin(yaw);
  const cy = Math.cos(yaw);
  return spatial(dx * cy - dz * sy, dx * sy + dz * cy, range);
}
