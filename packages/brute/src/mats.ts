// Materials of the boss model (procedural flesh, bone, horn, metal, mouth) plus glowing eye, gem and pus, all surfMat.
import { type SurfOpts, type SurfUniforms, surfMat } from '@wc3dev/render';
import type * as THREE from 'three/webgpu';
import { BRUTE_GLOW, BRUTE_SURF } from './data/mats.ts';

/** A surface material with a flat emissive colour on top (the rig changes emissive / emissiveIntensity per frame). */
function glowing(
  m: THREE.MeshPhysicalNodeMaterial,
  c: readonly [number, number, number],
): THREE.MeshPhysicalNodeMaterial {
  m.emissive.setRGB(...c);
  return m;
}

/** Builds the boss materials (all one shader program: surfMat settings are uniforms); the rig mutates eye / pus each
 * frame, so each rig needs its own set.
 *  `lite` (boss seen from far away): no clearcoat or sheen lobe (each costs per light and pixel), fewer noise
 *  octaves, no bump. */
export function bruteMats(U: SurfUniforms, lite = false) {
  const S = (o: SurfOpts): THREE.MeshPhysicalNodeMaterial =>
    surfMat(lite ? { ...o, cc: 0, sheen: 0, lite: true } : o, U);
  return {
    flesh: S(BRUTE_SURF.flesh),
    bone: S(BRUTE_SURF.bone),
    horn: S(BRUTE_SURF.horn),
    metalL: S(BRUTE_SURF.metalL),
    mouth: S(BRUTE_SURF.mouth),
    dark: S(BRUTE_SURF.dark),
    eye: glowing(S(BRUTE_SURF.dark), BRUTE_GLOW.eye),
    gem: glowing(S(BRUTE_SURF.dark), BRUTE_GLOW.gem),
    pus: glowing(S(BRUTE_SURF.pus), BRUTE_GLOW.pus),
  } as const;
}
export type BruteMats = ReturnType<typeof bruteMats>;
