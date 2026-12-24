// Blows shaped like a page or like a stroke of the brush.
import { rake } from '../sky/blows.ts';
import type { By, Force } from '../sky/war.ts';
import { fallsDue } from './realm.ts';

/** Everyone on a page `wide` metres across and `long` along `yaw`, its middle at (x, z). */
export function onPage(
  by: By,
  { x, z, yaw }: { x: number; z: number; yaw: number },
  wide: number,
  long: number,
  dmg: number,
  force: Force = {},
): number[] {
  return rake(by, x, z, yaw, -long / 2, long / 2, wide / 2, dmg, force);
}
const PARTS = 4;
/** A blade as wide as twice `half` that runs `far` metres over the ground within `lasts` seconds. */
export function sweepOut(
  hand: { by: By; cast: number },
  { x, z, yaw }: { x: number; z: number; yaw: number },
  { far, half, lasts }: { far: number; half: number; lasts: number },
  dmg: number,
  wait = 0,
): void {
  for (let k = 0; k < PARTS; k++)
    fallsDue(wait + (lasts * (k + 0.5)) / PARTS, 'cut', hand.by, hand.cast, x, z, {
      yaw,
      size: half,
      dmg,
      keys: [0.5 + (far * k) / PARTS, 0.5 + (far * (k + 1)) / PARTS],
    });
}
