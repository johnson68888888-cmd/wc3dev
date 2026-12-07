// Hero altar model: a stepped stone dais, a plinth with glowing runes under a brazier, four obelisks, two banners.
import type { Kit } from '@wc3dev/kit';

/** The brazier bowl on the plinth, model space m; building-models.ts puts its flame there. */
export const ALTAR_BRAZIER = { x: 0, y: 2.02, z: 0 } as const;

export function altarModel(k: Kit): void {
  k.foundation({ w: 2.9, d: 2.9, h: 0.35, block: 0.6, seed: 11 });
  k.box('rock', 2.2, 0.3, 2.2, [0, 0.5, 0], [0, 0, 0], 0.03);
  k.box('stone', 1.45, 0.25, 1.45, [0, 0.77, 0], [0, 0, 0], 0.03);
  for (let i = 0; i < 2; i++) k.box('rock', 1.0, 0.17, 0.32, [0, 0.09 + i * 0.17, 1.6 - i * 0.28], [0, 0, 0], 0.02);
  k.cyl('stone', 0.3, 0.4, 0.95, [0, 1.37, 0], [0, 0, 0], 8);
  k.cyl('metal', 0.42, 0.2, 0.2, [0, 1.94, 0], [0, 0, 0], 10);
  for (let a = 0; a < 4; a++) {
    const ry = (a * Math.PI) / 2;
    k.box('glow', 0.12, 0.3, 0.02, [Math.sin(ry) * 0.36, 1.35, Math.cos(ry) * 0.36], [0, ry, 0], 0);
  }
  for (const x of [-1.15, 1.15])
    for (const z of [-1.15, 1.15]) {
      k.box('stone', 0.3, 1.5, 0.3, [x, 1.1, z], [0, 0, 0], 0.03);
      k.cone('metal', 0.22, 0.4, [x, 2.05, z], 4);
    }
  for (const x of [-1.45, 1.45]) k.banner({ p: [x, 0, 0.9], h: 2.9, w: 0.5, len: 1.0, ry: Math.PI });
}
