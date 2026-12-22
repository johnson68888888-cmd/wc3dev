// Stone skin of the sleeping wyrm. It belongs to its one material: how much is still stone, and how hot the cracks are,
// comes from the mesh (`userData.bare`, `userData.heat`); without them it is living flesh.
import { fbm } from '@wc3dev/render';
import {
  materialMetalness,
  materialRoughness,
  mix,
  positionGeometry,
  smoothstep,
  texture,
  uniform,
  vec3,
} from 'three/tsl';
import * as T from 'three/webgpu';

/**
 * Where the crust breaks first, in the resting geometry: the skulls in the order they wake up in `ROUSE`, the chest.
 */
const SEEDS = [
  [0.234, 0.455, -0.167],
  [0.343, 0.503, -0.011],
  [0.319, 0.477, 0.191],
  [0.237, 0.267, 0.03],
].map((p) => new T.Vector3(...p));
/** Living flesh: the break has passed the whole body. */
const FREE = new T.Vector4(0, 0, 0, 9);

/** Turns what has not broken free of `m` to stone, and returns the glow of both. */
export function petrify(m, glow) {
  const bare = uniform(new T.Vector4()).onObjectUpdate(({ object }, self) =>
    self.value.copy(object.userData.bare ?? FREE),
  );
  const heat = uniform(0).onObjectUpdate(({ object }) => object.userData.heat ?? 0);
  const p = positionGeometry;
  const rough = fbm(p.mul(16)).toVar();
  const gap = (i, k) => p.distance(vec3(...SEEDS[i])).sub(bare[k]);
  const front = gap(0, 'x').min(gap(1, 'y')).min(gap(2, 'z')).min(gap(3, 'w')).add(rough.mul(0.03)).toVar();
  const stone = smoothstep(0, 0.004, front).toVar();
  const skin = texture(m.map).rgb.mul(vec3(m.color.r, m.color.g, m.color.b));
  const grey = skin
    .dot(vec3(0.3, 0.5, 0.2))
    .mul(1.5)
    .add(0.075)
    .add(rough.mul(0.035));
  m.colorNode = mix(skin, vec3(0.96, 0.95, 1).mul(grey), stone);
  m.roughnessNode = mix(materialRoughness, 0.94, stone);
  m.metalnessNode = mix(materialMetalness, 0, stone);
  // thin veins that widen and branch as the heat rises
  const vein = fbm(p.mul(11).add(4.7)).add(rough.mul(0.22)).abs();
  const crack = smoothstep(heat.mul(0.026).add(0.006), 0, vein).mul(heat);
  const rim = smoothstep(0.016, 0, front).mul(1.2);
  return mix(glow, vec3(0.42, 0.07, 1.35).mul(crack.mul(1.25).add(rim)), stone);
}
