// Compares two shots of the same scene: the share of changed pixels and the densest changed spot, and the diff picture.
import pixelmatch from 'pixelmatch';

export interface Picture {
  width: number;
  height: number;
  /** RGBA bytes. */
  data: Uint8ClampedArray;
}
export interface ShotDiff {
  /** Changed pixels / all pixels. */
  ratio: number;
  /** Changed share of the worst SPOT × SPOT square: catches a swapped icon that barely moves `ratio`. */
  spot: number;
  /** The old picture faded, changed pixels red. */
  picture: Picture;
}

/**
 * A shot is reported above either limit. The same build draws the same pixels, so this only lets a few stray ones by.
 */
export const LIMIT = { ratio: 0.0001, spot: 0.03 };
const SPOT = 32;
/** pixelmatch colour distance (0–1) below which a pixel counts as unchanged. */
const COLOUR = 0.1;

/** null: the sizes differ, nothing to compare pixel by pixel. */
export function diffShots(a: Picture, b: Picture): ShotDiff | null {
  const { width, height } = a;
  if (width !== b.width || height !== b.height) return null;
  const data = new Uint8ClampedArray(a.data.length);
  const changed = pixelmatch(a.data, b.data, data, width, height, { threshold: COLOUR });
  const densest = changed
    ? pixelmatch(a.data, b.data, null, width, height, { threshold: COLOUR, windowSize: SPOT })
    : 0;
  return { ratio: changed / (width * height), spot: densest / SPOT ** 2, picture: { width, height, data } };
}

export const isChanged = (d: ShotDiff | null): boolean => !d || d.ratio > LIMIT.ratio || d.spot > LIMIT.spot;
