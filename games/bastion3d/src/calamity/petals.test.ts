// Keep the lip and tooth anchors on both faces of the animated jaws.
import { expect, test } from 'vitest';
import { PETALS, Petals } from './petals.ts';

test('moving jaws put every vertex at the matching socket and keep smooth normals', () => {
  const jaw = new Petals();
  const geo = jaw.mesh.geometry;
  const p = geo.getAttribute('position').array;
  jaw.x = 19.4;
  jaw.y = 0.3;
  jaw.z = -11;
  jaw.r = 8.4;
  jaw.yaw = -2.2;
  for (const bend of [0, 0.0001, 1.2, -2.4]) {
    for (let k = 0; k < PETALS; k++) Object.assign(jaw.folds[k], { lift: 0.19 * k, bend, long: 0.7 + 0.1 * k });
    jaw.shape();
    let err = 0;
    for (let i = 0; i < p.length; i += 3) {
      const point = i / 3;
      const sheet = Math.floor(point / (27 * 11));
      const n = point % 11;
      const j = Math.floor(point / 11) % 27;
      const spot = jaw.spot(Math.floor(sheet / 2), n / 5 - 1, -0.14 + (1 + 0.14) * (j / 26), sheet % 2 === 1);
      for (let k = 0; k < 3; k++) err = Math.max(err, Math.abs(p[i + k] - spot.p[k]));
    }
    expect(err).toBeLessThan(0.000002);
    const norm = geo.getAttribute('normal').array.slice();
    geo.computeVertexNormals();
    expect(norm).toEqual(geo.getAttribute('normal').array);
  }
});
