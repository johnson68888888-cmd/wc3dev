// Measured anchors of the installed recruitment models, in world metres after the base is seated.
import { BufferGeometry, Float32BufferAttribute } from 'three/webgpu';
import { expect, test } from 'vitest';
import { STUDY_LIGHTS } from '../data/building-study.ts';
import { bindRecruitment, TEMPLE } from './recruitment-motion.ts';

function sample(key: Parameters<typeof bindRecruitment>[0], points: number[][]) {
  const geo = new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(points.flat(), 3))
    .setAttribute('color', new Float32BufferAttribute(points.flat(), 3));
  const shadow = new BufferGeometry();
  bindRecruitment(key, geo, shadow);
  const colour = geo.getAttribute('color');
  expect(shadow.getAttribute('color')).toBe(colour);
  return points.map((_, i) => Math.round((colour.getY(i) * 2 - 1) * 1e6) / 1e6 || 0);
}

test('the entire temple rises together, with a stationary pool, perimeter spires and pylons', () => {
  const weights = sample('lordAltar', [
    [0.04, 1.13, -0.8],
    [1.16, 2.02, 0.56],
    [-2.286, 3.55, -1.17],
    [2.37, 2.67, -1.16],
    [0.04, TEMPLE.tip, -0.8],
    [0.5, 2.5, -0.78],
    [0, 3.86, -2.8],
    [2.02, 4.05, -0.77],
    [0, 5.22, -0.8],
  ]);
  expect(weights.slice(0, 4)).toEqual([0, 0, 0, 0]);
  for (const w of weights.slice(4)) expect(w).toBeCloseTo(1, 6);
  const tip = STUDY_LIGHTS.lordAltar?.find((f) => f[7] === 0);
  expect(tip?.[1]).toBe(TEMPLE.tip);
  expect(tip?.[8]).toBe('tether');
  expect(TEMPLE.tip - TEMPLE.amplitude).toBeGreaterThan(TEMPLE.pool);
});

test('both pairs of chains interpolate between the stationary pylons and moving pyramid', () => {
  for (const side of [-1, 1]) {
    const points = [
      [2.31, 1.71],
      [1.85, 2.35],
      [1.4, 3.21],
      [2.31, 2.6],
      [2.14, 3.1],
      [2.0, 3.86],
    ];
    const w = sample(
      'lordAltar',
      points.map(([x, y]) => [side * x, y, -1]),
    );
    for (const i of [0, 3]) {
      expect(w[i]).toBe(0);
      expect(w[i + 1]).toBeGreaterThan(0);
      expect(w[i + 1]).toBeLessThan(1);
      expect(w[i + 2]).toBe(1);
    }
  }
});

test('the high pennant and all five hems fly while staffs, crossbars, roof and door stay fixed', () => {
  const locked = sample('mercenaryCamp', [
    [-0.05, 3.39, -0.3],
    [0.1, 2.82, -0.27],
    [-1.803, 1.293, -0.503],
    [0, 1.4, 1.86],
    [-2.22, 1.96, -0.49],
    [-1.7, 1.66, -1.27],
    [1.33, 2.01, -1.42],
    [1.81, 2.2, -1.2],
    [2.07, 1.55, -0.53],
    [1.64, 2.42, -1.6],
    [-2.01, 2.13, -0.78],
  ]);
  expect(locked.every((w) => w === 0)).toBe(true);
  const loose = sample('mercenaryCamp', [
    [1.1, 2.58, -0.41],
    [-1.88, 1.46, -0.86],
    [-1.39, 1.64, -1.54],
    [1.65, 1.57, -1.61],
    [2, 1.34, -1.26],
    [2.38, 1.3, -0.63],
  ]);
  for (const weight of loose) expect(weight).toBeLessThan(-0.3);
});
