// Far capacity budget in instance rows. Each row packs 16 floats in Crowd.
import { expect, test } from 'vitest';
import { ZGEO, ZVAR_COMMON } from './crowd-models.ts';
import { farCapacity, spareCrowd } from './crowd-size.ts';
import { MAXZ } from './zombies.ts';

test('only the common walkers reserve a full horde per LOD', () => {
  let total = 0;
  for (const [t, vs] of ZGEO.entries()) for (let v = 0; v < vs.length; v++) total += 3 * farCapacity(t, v);
  console.log('Far instance bytes', total * 16 * 4);
  for (const [t, vs] of ZGEO.entries())
    for (let v = 0; v < vs.length; v++) {
      const cap = farCapacity(t, v);
      expect(cap).toBeGreaterThan(0);
      if (t === 0 && v < ZVAR_COMMON[t]) expect(cap).toBe(MAXZ);
      if (v >= ZVAR_COMMON[t]) expect(cap).toBeLessThan(farCapacity(t, 0));
    }
  expect(total).toBeLessThan(3 * ZGEO.reduce((sum, vs, t) => sum + vs.length * farCapacity(t, 0), 0));
});

test('rare overflow uses available detail levels before falling back to a common model', () => {
  const [lo, mid, far, common] = Array.from({ length: 4 }, () => ({ n: 0, max: 1 }));
  const pick = () => spareCrowd(lo, lo, mid, far, common);
  for (const c of [lo, far, mid, common]) {
    expect(pick()).toBe(c);
    c.n++;
  }
});
