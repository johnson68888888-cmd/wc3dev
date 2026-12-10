// Frostmourne (霜之哀伤) runeblade geometry: bevelled barbed & notched extruded steel blade, recessed glowing cyan
// fuller runes, horned ram-skull crossguard with blazing eye sockets and crystalline pommel (PART.weapon).
import { type Figure, JOINT, WEAPON_PART as W } from '@wc3dev/figure';
import * as THREE from 'three/webgpu';
import { HSKIN as K, LCOL } from './hero-look.ts';

/** Rest-space Frostmourne tip offset below the right hand grip (m), measured by pose tests. */
export const LICH_GEAR = { tipDrop: 1.24, tipFwd: 0.04 } as const;

/** Half-width profile of Frostmourne's edge from guard (0) down to tip: wicked curved barbs & notched runeblade. */
const EDGE: readonly (readonly [number, number])[] = [
  [0.046, 0],
  [0.074, -0.04],
  [0.128, -0.075],
  [0.074, -0.11],
  [0.062, -0.16],
  [0.07, -0.3],
  [0.044, -0.335],
  [0.064, -0.37],
  [0.06, -0.58],
  [0.04, -0.615],
  [0.056, -0.65],
  [0.048, -0.92],
  [0, -1.14],
];

/** Bevelled extruded blade outline (shape x -> figure z, shape y -> figure y), `depth` thick along figure x. */
function bladeGeo(edge: readonly (readonly [number, number])[], k: number, depth: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-edge[0][0] * k, edge[0][1]);
  for (const [w, y] of edge) s.lineTo(w * k, y);
  for (let i = edge.length - 2; i >= 0; i--) s.lineTo(-edge[i][0] * k, edge[i][1]);
  const g = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.6,
    bevelSize: 0.006,
    bevelSegments: 1,
  });
  g.translate(0, 0, -depth / 2);
  return g;
}

function frostmourneBlade(F: Figure, X: number, h: number, Z: number): void {
  const y0 = h - 0.12;
  if (F.lo) {
    F.box(0.02, 1.1, 0.11, [X, y0 - 0.55, Z], W, LCOL.steel, [0, 0, 0], K.metal);
    return;
  }
  F.put(bladeGeo(EDGE, 1, 0.006), [X, y0, Z], W, LCOL.silver, [0, Math.PI / 2, 0], K.metal);
  F.put(bladeGeo(EDGE, 0.44, 0.017), [X, y0 - 0.01, Z], W, LCOL.plate, [0, Math.PI / 2, 0], K.metal);
  F.box(0.028, 0.8, 0.01, [X, y0 - 0.55, Z], W, LCOL.frost, [0, 0, 0], K.glow);
  for (let i = 0; i < 6; i++) {
    const y = y0 - 0.2 - i * 0.135;
    F.box(0.03, 0.009, 0.032, [X, y, Z], W, LCOL.frost, [0.35 * (i % 2 ? 1 : -1), 0, 0], K.glow);
  }
}

/** Adds Frostmourne (霜之哀伤) onto the Lich King's right hand grip (PART.weapon). */
export function buildFrostmourne(F: Figure): void {
  const [X, h, Z] = JOINT.hand(-1);
  F.T(
    [
      [X, h + 0.28, Z],
      [X, h - 0.06, Z],
    ],
    0.022,
    W,
    LCOL.leather,
    K.leather,
    { tub: 3, rad: 6, lump: 0.1 },
  );
  F.put(new THREE.OctahedronGeometry(0.036, 0), [X, h + 0.31, Z], W, LCOL.frost, [0, 0, 0], K.glow);
  F.put(new THREE.TorusGeometry(0.038, 0.011, 4, 8), [X, h + 0.31, Z], W, LCOL.silver, [0, Math.PI / 2, 0], K.metal);
  F.B([0.048, 0.056, 0.046], [X, h - 0.09, Z], W, LCOL.bone, K.metal, 0.06, [7, 5]);
  F.fine(() => {
    for (const sz of [-1, 1]) {
      F.B([0.01, 0.008, 0.007], [X + 0.044, h - 0.08, Z + sz * 0.018], W, LCOL.frost, K.glow, 0, [5, 4]);
    }
  });
  for (const sz of [-1, 1]) {
    F.T(
      [
        [X, h - 0.07, Z + sz * 0.03],
        [X, h - 0.015, Z + sz * 0.125],
        [X, h - 0.085, Z + sz * 0.215],
        [X, h - 0.185, Z + sz * 0.198],
      ],
      (t) => 0.03 * (1 - 0.74 * t),
      W,
      LCOL.silver,
      K.metal,
      { tub: 6, rad: 5, lump: 0.06 },
    );
  }
  frostmourneBlade(F, X, h, Z);
}
