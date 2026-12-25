// A tower with nobody in reach looks round and breathes; one at work holds still for its aim.
import { expect, test } from 'vitest';
import { TOWER, type TowerId } from '../data/sky-war.ts';
import type { Machine } from './machine.ts';
import { Tower } from './tower.ts';
import { poseTower } from './tower-gear.ts';

const IDS = Object.keys(TOWER) as TowerId[];
/** Writes down every pose it is given. */
function dummy(): { m: Machine; seen: () => string } {
  const last = new Map<string, unknown>();
  const m = { charge: 0, part: () => ({}), pose: (n: string, ...v: unknown[]) => last.set(n, v) };
  return { m: m as unknown as Machine, seen: () => JSON.stringify([...last]) };
}
function poses(w: Tower, frames: number): Set<string> {
  const { id } = w;
  const { m, seen } = dummy();
  const out = new Set<string>();
  for (let k = 0; k < frames; k++) {
    if (id === 'T04' && w.supply === 'on' && !w.mark) w.spin += 0.01; // its orb turns on the tower's own clock
    poseTower(m, w, 0, 0.1);
    out.add(seen());
  }
  return out;
}
test.each(IDS)('%s is never still while it waits', (id) => {
  expect(poses(new Tower(id, 0, 0, 0), 120).size).toBeGreaterThan(80);
});
test.each(IDS)('%s without current or with a mark does not look round', (id) => {
  const dead = new Tower(id, 0, 0, 0);
  dead.supply = 'off';
  expect(poses(dead, 60).size).toBe(1);
  const busy = new Tower(id, 0, 0, 0);
  busy.mark = 7;
  expect(poses(busy, 60).size).toBe(1);
});
