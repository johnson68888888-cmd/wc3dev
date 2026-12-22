// Horde combat • fracture

import { groundY } from '../world/heights.ts';
import { ease, ink, vector } from './geometry.mjs';
import { ribbon } from './oak-fx.mjs';
import { tongue } from './plume.mjs';
import { active, noise } from './stage.mjs';

function fault(p, age, r, color, seed) {
  if (age < 0 || age > 1.42) return;
  const n = active.length > 4 ? 5 : 9;
  for (let j = 0; j < n; j++) {
    let prev = p;
    const far = 0.55 + noise(j + 18) * 0.62;
    const go = 0.13 + 0.12 * noise(j + 6);
    for (let i = 1; i <= 5; i++) {
      const u = ease((age - 0.05 * noise(j + 2)) / go);
      const a = 2.399 * j + seed + 0.62 * (noise(j * 7 + i) - 0.5) + 0.45 * noise(j + 17);
      const l = (u * r * far * i) / 5;
      const q = p.clone().add(vector(Math.sin(a) * l, 0, Math.cos(a) * l));
      q.y = groundY(q.x, q.z) + 0.044;
      // The far ends go dark first.
      const cool = 1 - ease((age - 0.34 + 0.055 * i) / 0.66);
      const low = cool * cool;
      const hot = ink(
        [color[0], color[1] * (1 - 0.13 * i) * (0.12 + 0.88 * low), color[2] * (1 - 0.18 * i) * low],
        1.75 * cool * (1 - 0.1 * i),
      );
      if (cool > 0.01 && (active.length < 5 || i % 2 === 0))
        ribbon(
          prev,
          q,
          r * 0.046 * (1 - i / 6.3) * (0.7 + 0.6 * noise(j * 5 + i)),
          hot,
          0.02,
          0.02 + 0.1 * (i === 5 ? 8 : 0),
        );
      fissureFlame(i, j, age, go, r, q, color, a);
      prev = q;
    }
  }
}

export { fault };

function fissureFlame(i, j, age, go, r, q, color, a) {
  if (i < 5 && i > 1 && (i + j) % 2) {
    const b = (age - go * (i / 5) - 0.02) / (0.46 + 0.24 * noise(j + i * 3));
    const tall = r * (0.62 - 0.095 * i) * (0.55 + 0.75 * noise(j * 3 + i));
    if (b > 0 && b < 1 && (active.length < 5 || j % 2))
      tongue(q, tall, tall * 0.46, b, j * 2.3 + i, ink(color, 1.15), vector(Math.sin(a) * 0.5, 0, Math.cos(a) * 0.5));
  }
}
