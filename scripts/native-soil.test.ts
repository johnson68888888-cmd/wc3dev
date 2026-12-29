// The painted earth layer of the native client: it repeats without a step and keeps the colour its neighbours expect.
import { expect, test } from 'vitest';
// @ts-expect-error The baking tools are plain JavaScript.
import { chain, soil } from '../native/bastion/tools/soil.mjs';

const n = 256;
/** A slope from left to right: the worst picture to repeat. */
const slope = Uint8Array.from({ length: n * n * 3 }, (_, i) => 80 + (Math.floor(i / 3) % n) / 4 + ((i * 7919) % 13));

test('opposite edges of the earth meet', () => {
  const { alb } = soil(slope, n);
  let step = 0;
  for (let y = 0; y < n; y++) step += ((alb[y * n * 4] ?? 0) - (alb[(y * n + n - 1) * 4] ?? 0)) / n;
  expect(Math.abs(step)).toBeLessThan(3);
});

test('the earth keeps the mean colour and height of the layer it replaced', () => {
  const { alb, nrm } = soil(slope, n);
  const last = chain(alb, n).subarray(-4);
  for (const [k, v] of [103, 89, 73, 92].entries()) expect(Math.abs((last[k] ?? 0) - v)).toBeLessThan(4);
  expect(chain(nrm, n).length).toBe((4 * (4 * n * n - 1)) / 3);
});
