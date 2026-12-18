// Validate the catalogue used by both direct links and the camera controls.
import { expect, test } from 'vitest';
import { EXHIBITS } from '../data/model-lab.ts';

test('the lab can address each model by name and has a usable orbit frame', () => {
  expect(new Set(EXHIBITS.map((a) => a.name)).size).toBe(EXHIBITS.length);
  expect(EXHIBITS.filter((a) => 'overview' in a && a.overview === 'duel')).toHaveLength(1);
  const slots = new Set<string>();
  for (const a of EXHIBITS) {
    expect([a.x, a.z, ...a.frame].every(Number.isFinite)).toBe(true);
    expect(a.frame[0]).toBeGreaterThan(1);
    expect(a.frame[3]).toBeGreaterThan(0);
    expect(a.frame[3]).toBeLessThan(Math.PI / 2);
    if ('overview' in a) continue;
    const key = [a.x, a.z].join('/');
    expect(slots.has(key), a.name).toBe(false);
    slots.add(key);
  }
});
