// weatherFall: hidden until shown, strength scales the drawn count (clamped), the centre is shared with the shader.
import { uniform } from 'three/tsl';
import { expect, it } from 'vitest';
import { weatherFall } from './weather.ts';

const RAIN = {
  n: 1000,
  box: [40, 20, 40],
  speed: 18,
  size: [0.03, 0.8],
  color: [0.6, 0.65, 0.7],
  opacity: 0.4,
} as const;

it('draws strength × n drops, none (and hidden) at 0', () => {
  const f = weatherFall(RAIN, uniform(0));
  expect(f.sprite.visible).toBe(false);
  f.show(0.5);
  expect(f.sprite.count).toBe(500);
  expect(f.sprite.visible).toBe(true);
  f.show(3);
  expect(f.sprite.count).toBe(RAIN.n);
  f.show(0);
  expect(f.sprite.visible).toBe(false);
});
