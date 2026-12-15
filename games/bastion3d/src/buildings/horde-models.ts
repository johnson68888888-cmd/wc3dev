// Placeholder models for the horde's buildings (flesh, bone, pus from the boss materials): a flesh mound with a
// maw for the nests, a bone spike for the tower, a blood pool ringed with ribs. Model space m, base at y 0.
import type { Kit } from '@wc3dev/kit';

/** A flesh mound `r` m across at the base, `h` m tall, with pus sacs and bone ribs; `crown`: the main nest's horns. */
function mound(k: Kit, r: number, h: number, crown: boolean): void {
  k.cyl('flesh', r * 0.55, r, h * 0.55, [0, h * 0.27, 0], [0, 0, 0], 10);
  k.cyl('flesh', r * 0.25, r * 0.55, h * 0.35, [0, h * 0.72, 0], [0, 0, 0], 9);
  k.cyl('mouth', r * 0.22, r * 0.22, 0.12, [0, h * 0.9, 0], [0, 0, 0], 8);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const x = Math.sin(a) * r * 0.82;
    const z = Math.cos(a) * r * 0.82;
    k.cyl('pus', 0.32, 0.4, 0.5, [x, 0.25, z], [0, 0, 0], 7);
    k.beam('bone', [x * 1.05, 0, z * 1.05], [x * 0.5, h * 0.6, z * 0.5], 0.16);
  }
  if (!crown) return;
  for (const s of [-1, 1]) k.cone('horn', 0.35, h * 0.55, [s * r * 0.3, h * 1.1, 0], 8, [0, 0, -s * 0.35]);
}

export const HORDE_MODELS: Record<string, (k: Kit) => void> = {
  hive(k: Kit): void {
    mound(k, 3.1, 6.5, true);
  },
  nest(k: Kit): void {
    mound(k, 2.6, 5, false);
  },
  spike(k: Kit): void {
    k.cyl('flesh', 0.6, 1.0, 0.8, [0, 0.4, 0], [0, 0, 0], 8);
    k.cone('bone', 0.45, 4.2, [0, 2.9, 0], 7);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      k.cone('bone', 0.18, 1.6, [Math.sin(a) * 0.55, 1.4, Math.cos(a) * 0.55], 6, [
        Math.cos(a) * 0.5,
        0,
        -Math.sin(a) * 0.5,
      ]);
    }
  },
  pool(k: Kit): void {
    k.cyl('flesh', 1.9, 2.0, 0.45, [0, 0.22, 0], [0, 0, 0], 12);
    k.cyl('pus', 1.55, 1.55, 0.06, [0, 0.47, 0], [0, 0, 0], 12);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      k.beam('bone', [Math.sin(a) * 1.9, 0.3, Math.cos(a) * 1.9], [Math.sin(a) * 1.2, 1.6, Math.cos(a) * 1.2], 0.12);
    }
  },
};
