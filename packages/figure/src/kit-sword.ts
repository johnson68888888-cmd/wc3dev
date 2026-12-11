// Plate-armour kit, weapon: runic greatsword hanging point-down from the grip (blade width along z, flat along x):
// bevelled blade with a sharpened lighter edge, recessed fuller with glowing rune glyphs, crossguard with bone spikes
// and a gem, leather-wrapped grip, spiked pommel. Rest-pose figure space, weapon part.
import type { Vec3 } from '@wc3dev/procgeo';
import * as THREE from 'three/webgpu';
import { boneSpike, type KitLook } from './kit-core.ts';
import type { Prims } from './prims.ts';
import { JOINT, WEAPON_PART } from './rig.ts';

/** Greatsword: grip point, blade length / half width below the guard, guard half span, rune glyph count. */
export interface SwordKit {
  grip?: Vec3;
  len?: number;
  w?: number;
  guard?: number;
  runes?: number;
}

const W = WEAPON_PART;

/** Blade outline (half width, y from the guard down): straight, slight waist, long point. */
function outline(len: number, w: number): [number, number][] {
  return [
    [w * 0.92, 0],
    [w, -len * 0.08],
    [w * 0.94, -len * 0.45],
    [w * 0.86, -len * 0.75],
    [w * 0.55, -len * 0.92],
    [0, -len],
  ];
}

/** Extruded blade outline scaled by k across, `depth` thick, bevelled (shape x -> figure z, y -> y). */
function bladeGeo(edge: readonly [number, number][], k: number, depth: number, bev: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-edge[0][0] * k, edge[0][1]);
  for (const [w, y] of edge) s.lineTo(w * k, y);
  for (let i = edge.length - 2; i >= 0; i--) s.lineTo(-edge[i][0] * k, edge[i][1]);
  const g = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.7,
    bevelSize: bev,
    bevelSegments: 2,
  });
  g.translate(0, 0, -depth / 2);
  return g;
}

/** Runic greatsword in the grip (default: the right hand). */
export function greatsword(F: Prims, L: KitLook, o: SwordKit = {}): void {
  const { grip = JOINT.hand(-1), len = 1.14, w = 0.058, guard = 0.2, runes = 7 } = o;
  const [X, h, Z] = grip;
  const y0 = h - 0.12;
  blade(F, L, [X, y0, Z], len, w, runes);
  hilt(F, L, X, h, Z, guard);
}

function blade(F: Prims, L: KitLook, at: Vec3, len: number, w: number, runes: number): void {
  const [X, y0, Z] = at;
  const rot: Vec3 = [0, Math.PI / 2, 0];
  const edge = outline(len, w);
  if (F.lo) {
    F.put(bladeGeo(edge, 1, 0.008, 0.004), at, W, L.plate, rot, L.ids.metal);
    return;
  }
  F.put(bladeGeo(edge, 1, 0.003, 0.007), at, W, L.edge, rot, L.ids.metal);
  F.put(bladeGeo(edge, 0.62, 0.008, 0.006), [X, y0 - 0.005, Z], W, L.plate, rot, L.ids.metal);
  const fl = len * 0.72;
  for (const sx of [-1, 1]) {
    const x = X + sx * 0.0105;
    F.box(0.003, fl, 0.026, [x, y0 - 0.04 - fl / 2, Z], W, L.dark, [0, 0, 0], L.ids.metal);
    for (let i = 0; i < runes; i++) {
      const y = y0 - 0.09 - (i + 0.5) * ((fl - 0.08) / runes);
      const a = (i % 3) - 1;
      F.box(0.004, 0.034, 0.006, [x + sx * 0.0015, y, Z], W, L.glow, [a * 0.5, 0, 0], L.ids.glow);
      F.box(0.004, 0.005, 0.016, [x + sx * 0.0015, y + (i % 2 ? 0.01 : -0.01), Z], W, L.glow, [0, 0, 0], L.ids.glow);
    }
  }
}

function hilt(F: Prims, L: KitLook, X: number, h: number, Z: number, guard: number): void {
  const wrap = (t: number): number => 0.021 * (1 + 0.12 * Math.abs(Math.sin(t * Math.PI * 9)));
  F.T(
    [
      [X, h + 0.25, Z],
      [X, h - 0.07, Z],
    ],
    wrap,
    W,
    L.leather,
    L.ids.leather,
    { tub: 18, rad: 7, lump: 0 },
  );
  // crossguard: a swept, flattened bar with flared ends, bone spikes off both tips and a glowing gem at the centre
  const bar: Vec3[] = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8 - 0.5;
    bar.push([X, h - 0.095 + 0.07 * t * t * 4, Z + t * 2 * guard]);
  }
  F.T(bar, (t) => 0.02 * (1 + 0.6 * (2 * t - 1) ** 2), W, L.plate, L.ids.metal, { tub: 12, rad: 7, lump: 0, sx: 0.7 });
  F.B([0.03, 0.045, 0.045], [X, h - 0.1, Z], W, L.edge, L.ids.metal, 0.02, [8, 6]);
  F.put(new THREE.OctahedronGeometry(0.02, 0), [X + 0.024, h - 0.1, Z], W, L.glow, [0, 0, 0.6], L.ids.glow);
  F.put(new THREE.OctahedronGeometry(0.02, 0), [X - 0.024, h - 0.1, Z], W, L.glow, [0, 0, 0.6], L.ids.glow);
  F.fine(() => {
    for (const sz of [-1, 1]) {
      const tip: Vec3 = [X, h - 0.095 + 0.07, Z + sz * guard];
      boneSpike(F, L, tip, [0, 0.55, sz], 0.09, 0.016, W);
      boneSpike(F, L, [X, tip[1] - 0.02, tip[2] - sz * 0.03], [0, -1, sz * 0.4], 0.07, 0.013, W);
    }
  });
  F.B([0.032, 0.036, 0.032], [X, h + 0.28, Z], W, L.plate, L.ids.metal, 0.03, [8, 6]);
  F.fine(() => boneSpike(F, L, [X, h + 0.31, Z], [0, 1, 0], 0.06, 0.014, W, L.edge));
}
