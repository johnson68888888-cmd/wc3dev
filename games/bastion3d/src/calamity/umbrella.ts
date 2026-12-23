// The widow's umbrella: its model came with normals that point anywhere and scraps of white lace printed on the cloth.

import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { atan, mix, positionGeometry, sin, smoothstep, texture, vec3 } from 'three/tsl';
import * as T from 'three/webgpu';
import { bloodSilk } from './blood-silk.ts';

/** Ribs, one of them straight ahead; and in metres, how wide they are with their thorns, and where the lace begins. */
const [RIBS, THORNS, LACE] = [10, 0.36, 4.1] as const;
/** Taut cloth of two layers, each seen from its own side; between the ribs nothing on it is pale. */
export function umbrellaCloth(src: T.MeshStandardMaterial): T.Material {
  const own = src.clone();
  own.normalMap = own.roughnessMap = own.metalnessMap = null;
  const m = bloodSilk(own, {});
  if (!(m instanceof T.MeshStandardNodeMaterial) || !src.map) return m;
  Object.assign(m, { roughness: 0.62, metalness: 0.1, side: T.FrontSide });
  const p = positionGeometry;
  const r = p.xz.length();
  // metres to the nearest rib
  const off = sin(atan(p.z, p.x).mul(RIBS / 2))
    .abs()
    .mul(r)
    .mul(2 / RIBS);
  const cloth = smoothstep(THORNS * 0.7, THORNS, off).mul(smoothstep(LACE, LACE - 0.25, r));
  const paint = texture(src.map).rgb;
  const pale = smoothstep(0.03, 0.09, paint.g);
  m.colorNode = mix(paint, vec3(0.105, 0.006, 0.011), cloth.mul(pale));
  return m;
}
/** Gives the umbrella normals of its own; its cloth is too thin to take its own shadow without flicker. */
export function mendUmbrella(root: T.Object3D): void {
  root.traverse((o) => {
    if (o instanceof T.Mesh) o.geometry = toCreasedNormals(o.geometry, 0.9);
    o.receiveShadow = false;
  });
}
