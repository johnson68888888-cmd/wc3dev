// Flesh knits together before a boss wakes, and what it leaves behind crumbles. One material serves the living, the
// sleeping and the ruin: how whole a mesh is comes from the mesh (`userData.weave`, 1 unless set).
import { fbm } from '@wc3dev/render';
import { float, positionGeometry, smoothstep, uniform, vec3 } from 'three/tsl';

/** `low` and `high`: the span of the resting geometry's y. Adds the mask and its glowing edge to a node material. */
export function weave(mat, low, high, [r, g, b], glow) {
  const whole = uniform(1).onObjectUpdate(({ object }) => object.userData.weave ?? 1);
  const p = positionGeometry;
  const up = p.y.sub(low).div(high - low);
  const grain = fbm(p.mul(9)).mul(0.5).add(up.mul(0.55)).add(0.3);
  const left = whole.mul(1.7).sub(grain);
  mat.maskNode = left.greaterThan(0);
  const edge = smoothstep(0.045, 0, left).mul(whole.lessThan(0.999).select(float(1), float(0)));
  const hot = vec3(r, g, b).mul(edge.mul(1.6));
  mat.emissiveNode = glow ? glow.add(hot) : hot;
}
export function setWeave(root, k) {
  root.traverse((o) => {
    if (o.isMesh) o.userData.weave = k;
  });
}
