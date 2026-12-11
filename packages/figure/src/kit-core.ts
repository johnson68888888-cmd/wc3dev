// Plate-armour kit core: the look a kit piece is painted with (colours and aSkin ids) and the helpers that put
// bevelled shells, spikes and horns onto a figure (fewer segments in the low LODs).
import type { Rgb, Vec3 } from '@wc3dev/procgeo';
import * as THREE from 'three/webgpu';
import { type ShellOpts, shellGeo } from './plate.ts';
import type { Prims } from './prims.ts';

/** Colours and aSkin surface ids of a kit: plate (and its worn edge), dark underlayer, cloth, leather, bone, glow. */
export interface KitLook {
  plate: Rgb;
  edge: Rgb;
  dark: Rgb;
  cloth: Rgb;
  leather: Rgb;
  bone: Rgb;
  horn: Rgb;
  glow: Rgb;
  ids: { metal: number; cloth: number; leather: number; bone: number; glow: number; eye: number };
}

/** Face colour, edge colour and aSkin id of a shell (default: the kit's plate, worn edge and metal). */
export type Paint3 = readonly [Rgb, Rgb, number];

/**
 * Puts a bevelled shell (face + lighter edge; low LODs: a coarse outer face) at p, rotated r (Euler XYZ), on `part`.
 */
export function plate(
  F: Prims,
  L: KitLook,
  o: ShellOpts,
  part: number,
  p: Vec3 = [0, 0, 0],
  r: Vec3 = [0, 0, 0],
  paint: Paint3 = [L.plate, L.edge, L.ids.metal],
): void {
  if (F.lo) {
    const lite = { ...o, nu: Math.max(2, Math.round((o.nu ?? 12) / 3)), nv: Math.max(1, Math.round((o.nv ?? 8) / 4)) };
    F.put(shellGeo({ ...lite, lite: true }).face, p, part, paint[0], r, paint[2]);
    return;
  }
  const s = shellGeo(o);
  F.put(s.face, p, part, paint[0], r, paint[2]);
  F.put(s.edge, p, part, paint[1], r, paint[2]);
}

/** Cone spike of length len from base point p along direction d (unit), bone-coloured by default. */
export function boneSpike(
  F: Prims,
  L: KitLook,
  p: Vec3,
  d: Vec3,
  len: number,
  r: number,
  part: number,
  col = L.bone,
): void {
  const g = new THREE.ConeGeometry(r, len, F.lo ? 4 : 7, 1);
  g.translate(0, len / 2, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...d).normalize());
  g.applyQuaternion(q);
  F.put(g, p, part, col, [0, 0, 0], L.ids.bone);
}

/** Ridged, tapering horn along pts (rings every ~3 cm), horn-coloured. */
export function horn(F: Prims, L: KitLook, pts: readonly Vec3[], r0: number, part: number): void {
  F.T(pts, (t) => r0 * (1 - 0.88 * t) * (1 + 0.08 * Math.sin(t * 34)), part, L.horn, L.ids.bone, {
    tub: 18,
    rad: 9,
    lump: 0.02,
    cap1: true,
  });
}
