// What comes off a figure is left behind it, streams, marks the ground, and knows where it comes off.
import * as T from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import SPOTS from '../data/arcane-spots.json' with { type: 'json' };
import type { Mage } from './mage.ts';
import type { MageBody } from './mage-view.ts';
import { follow, lagOf, steps, tail, type Worn } from './wake.ts';

const worn = (m: Mage, x: number, now: number): Worn => {
  const root = new T.Object3D();
  root.position.set(x, 0, 0);
  return { m, b: { root } as unknown as MageBody, t: 0, now, on: 1, surge: 1 };
};
const walk = (m: Mage, seconds: number, speed: number): Worn => {
  let w = worn(m, 0, 0);
  for (let k = 0; k <= seconds * 60; k++) {
    w = worn(m, (k / 60) * speed, k / 60);
    follow(w);
  }
  return w;
};
const someone = (): Mage => ({ who: 3, yaw: 0 }) as unknown as Mage;

describe('what a figure leaves behind', () => {
  it('stays where it was let go', () => {
    const w = walk(someone(), 2, 3);
    expect(lagOf(w, 0.5)[0]).toBeCloseTo(-1.5, 1);
    expect(lagOf(w, 0)[0]).toBeCloseTo(0, 5);
  });
  it('is not dragged across the field after a leap or a reset', () => {
    const m = someone();
    walk(m, 1, 3);
    const far = worn(m, 40, 1.05);
    follow(far);
    expect(Math.abs(lagOf(far, 0.5)[0])).toBeLessThan(0.1);
    const early = worn(m, 40, 0.1);
    follow(early);
    expect(Math.abs(lagOf(early, 0.5)[0])).toBeLessThan(0.1);
  });
  it('streams from one who stands still', () => {
    const w = walk(someone(), 2, 0);
    const line = tail(w, 'x', [0, 4, 0], 1, [0, 0, -1], 0);
    expect(line(1)).toEqual([0, 4, 0]);
    expect(line(0)[2]).toBeCloseTo(-1, 5);
  });
  it('marks the ground step by step and lets old marks go', () => {
    const m = someone();
    let most = 0;
    for (let k = 0; k < 300; k++) {
      let n = 0;
      steps(worn(m, k * 0.05, k / 60), 1, 1.5, () => n++);
      most = Math.max(most, n);
    }
    expect(most).toBeGreaterThan(2);
    expect(most).toBeLessThan(8);
  });
});
it('knows points of the skin for every archmage and form of the master', () => {
  expect(Object.keys(SPOTS).sort()).toEqual(['E01S', 'E02R', 'E03R', 'E04R', 'E05R', 'F1', 'S03A', 'S07']);
  for (const sets of Object.values(SPOTS))
    for (const points of Object.values(sets)) expect(points.length).toBeGreaterThan(0);
});
