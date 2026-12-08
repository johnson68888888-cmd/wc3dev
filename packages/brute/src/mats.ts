// Materials of the boss model (procedural flesh, bone, horn, metal, mouth) plus glowing eye, gem and pus.
import { type SurfOpts, type SurfUniforms, surfMat } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { BRUTE_SURF } from './data/mats.ts';

/** Builds the boss materials; the rig mutates eye / pus each frame, so each rig needs its own set.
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
    eye: new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(7.0, 2.4, 0.4) }),
    gem: new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0.7, 4.0, 0.5) }),
    pus: new THREE.MeshPhysicalNodeMaterial({
      color: new THREE.Color(0.06, 0.12, 0.03),
      emissive: new THREE.Color(0.35, 1.0, 0.2),
      emissiveIntensity: 1,
      roughness: 0.12,
      clearcoat: 1,
      clearcoatRoughness: 0.1,
    }),
  } as const;
}
export type BruteMats = ReturnType<typeof bruteMats>;
