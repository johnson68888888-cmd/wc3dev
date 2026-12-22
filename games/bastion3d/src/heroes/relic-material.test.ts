// The lit edge follows the outline of the sword, also where its triangles are longer than one sample.
import { BoxGeometry, ConeGeometry } from 'three/webgpu';
import { expect, test } from 'vitest';
import { edgeWidths } from './relic-material.ts';

test('every vertex knows how wide the sword is at its height', () => {
  const box = edgeWidths(new BoxGeometry(0.2, 1, 0.05));
  for (const w of box) expect(w).toBeCloseTo(0.1);
  const cone = new ConeGeometry(0.1, 1, 4, 4);
  const pos = cone.getAttribute('position');
  for (const [i, w] of edgeWidths(cone).entries()) {
    expect(w).toBeGreaterThan(0);
    expect(w).toBeGreaterThanOrEqual(Math.abs(pos.getX(i)) - 1e-6);
    expect(w).toBeLessThan(0.1 * (0.5 - pos.getY(i)) + 0.01);
  }
});
