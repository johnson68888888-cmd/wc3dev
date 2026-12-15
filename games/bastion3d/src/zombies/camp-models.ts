// Neutral camp markers. Leave the centre open for the sleeping leader, with the taller silhouettes behind it.
import { TAU } from '@wc3dev/core';
import type { Kit } from '@wc3dev/kit';

const flat = [0, 0, 0] as const;

// A broken ring of fieldstones, crossed logs and a cluster of faceted flames.
function fire(k: Kit, lit: boolean): void {
  for (let i = 0; i < 9; i++) {
    const a = (TAU * i) / 9;
    k.box(
      'rock',
      0.42,
      0.29 + (i % 3) * 0.06,
      0.36,
      [0.66 * Math.sin(a), 0.12, 0.8 + 0.66 * Math.cos(a)],
      [0.12, a, i * 0.2],
      0.04,
    );
  }
  for (const s of [-1, 1]) {
    k.cyl('bark', 0.12, 0.13, 1.26, [0, 0.22 + s * 0.08, 0.8], [0, s * 0.72, Math.PI / 2], 6);
    if (lit) k.cone('glow', 0.22, 0.7, [s * 0.26, 0.64, 0.89], 5);
  }
  if (lit) k.cone('glow', 0.34, 1.22, [0, 0.92, 0.74], 6);
}

// The pale, pitted lime layer doubles as weathered bone within the shared building palette.
function totem(k: Kit, lit: boolean): void {
  const bone = 'plaster';
  k.cyl('bark', 0.17, 0.29, 2.8, [0, 1.36, -0.8], flat, 7);
  for (const y of [0.55, 1.76, 2.1]) k.cyl('burlap', 0.26, 0.28, 0.16, [0, y, -0.8], flat, 8);
  k.cyl(bone, 0.46, 0.56, 0.66, [0, 2.68, -0.56], flat, 8);
  k.cyl(bone, 0.43, 0.26, 0.35, [0, 2.2, -0.42], flat, 6);
  for (const s of [-1, 1]) {
    k.box(lit ? 'glow' : 'metal', 0.22, 0.15, 0.1, [s * 0.21, 2.59, -0.07], [0, s * 0.38, s * 0.34], 0);
    k.beam(bone, [s * 0.38, 2.75, -0.6], [s * 0.92, 3.06, -0.5], 0.18);
    k.cone(bone, 0.16, 0.72, [s * 0.92, 3.36, -0.5], 5);
    k.beam(bone, [s * 0.9, 0.1, -0.68], [-s * 0.86, 1.94, -0.72], 0.13);
    for (let i = 0; i < 3; i++) {
      const x = s * (0.42 + i * 0.23);
      k.cyl(bone, 0.09, 0.12, 1.15, [x, 0.2, -0.5 + i * 0.24], [0.3, 0, s * (0.66 + i * 0.25)], 5);
    }
  }
}

// A stepped octagonal dais with four inscribed standing stones and a broken circle of inlays.
function altar(k: Kit, lit: boolean): void {
  const rune = lit ? 'glow' : 'metal';
  k.cyl('rock', 1.85, 2, 0.2, [0, 0.02, 0], flat, 8);
  k.cyl('stone', 1.54, 1.68, 0.16, [0, 0.17, 0], flat, 8);
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8;
    const x = Math.sin(a);
    const z = Math.cos(a);
    k.box(rune, 0.72, 0.035, 0.095, [x * 1.07, 0.26, z * 1.07], [0, a, 0], 0);
    if (i % 2 === 0) continue;
    const h = z < 0 ? 2.65 : 1.35;
    k.cyl('rock', 0.34, 0.47, h, [x * 1.6, h / 2, z * 1.6], [0, Math.PI / 4, 0], 4);
    k.cyl(rune, 0.38, 0.39, 0.13, [x * 1.6, h, z * 1.6], [0, Math.PI / 4, 0], 4);
    k.cone('rock', 0.41, 0.63, [x * 1.6, h + 0.36, z * 1.6], 4);
    const front = z * 1.6 + 0.27;
    k.box(rune, 0.07, 0.66, 0.08, [x * 1.6, h - 0.54, front], flat, 0);
    for (const s of [-1, 1]) k.box(rune, 0.07, 0.31, 0.08, [x * 1.6 + s * 0.1, h - 0.43, front], [0, 0, -s * 0.72], 0);
  }
}

export const CAMP_MODELS = [fire, totem, altar].map((build, tier) => ({
  lit: { key: `camp:${tier}:lit`, recipe: (k: Kit) => build(k, true) },
  dark: { key: `camp:${tier}:dark`, recipe: (k: Kit) => build(k, false) },
}));
