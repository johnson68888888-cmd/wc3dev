// The screenshot comparison: what counts as a changed shot.
import { expect, it } from 'vitest';
import { diffShots, isChanged, LIMIT, type Picture } from './shot-diff.ts';

const W = 320;
const H = 200;
/** A flat grey picture with an optional white square. */
function shot(size = 0, x = 40, y = 40): Picture {
  const data = new Uint8ClampedArray(W * H * 4).fill(255);
  for (let i = 0; i < W * H; i++) {
    const inside = i % W >= x && i % W < x + size && i >= y * W && i < (y + size) * W;
    if (!inside) data.fill(90, i * 4, i * 4 + 3);
  }
  return { width: W, height: H, data };
}

it('finds nothing between equal shots', () => {
  const d = diffShots(shot(), shot());
  expect(d).toMatchObject({ ratio: 0, spot: 0 });
  expect(isChanged(d)).toBe(false);
});

it('reports a small change that fills a spot even when the whole picture hardly moves', () => {
  // just over the spot limit
  const size = Math.ceil(32 * Math.sqrt(LIMIT.spot)) + 2;
  const d = diffShots(shot(), shot(size));
  expect(d?.spot).toBeGreaterThan(LIMIT.spot);
  expect(isChanged(d && { ...d, ratio: 0 })).toBe(true);
});

it('marks the changed pixels red in the diff picture', () => {
  const d = diffShots(shot(), shot(20));
  const at = (50 * W + 50) * 4;
  expect([...(d?.picture.data.slice(at, at + 3) ?? [])]).toEqual([255, 0, 0]);
});

it('counts a missing baseline or another size as a change', () => {
  expect(isChanged(diffShots(shot(), { width: 1, height: 1, data: new Uint8ClampedArray(4) }))).toBe(true);
  expect(isChanged(null)).toBe(true);
});
