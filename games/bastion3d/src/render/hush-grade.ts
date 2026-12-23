// A place where time stands still: everything in it loses its colour but what is red. Resolved against scene depth, so
// it ends in the world and not on the screen.
import { getViewPosition, If, mix, screenUV, smoothstep, uniform, vec3 } from 'three/tsl';
import { type Matrix4, type Node, type TextureNode, Vector4 } from 'three/webgpu';

/** World x, z and radius of the place, and how much of it is felt 0..1. */
export const hushField = uniform(new Vector4());
/** The light on its edge while it spreads. */
export const hushLip = uniform(0);
export function hushGrade(
  rgb: Node<'vec3'>,
  depth: TextureNode,
  clip: ReturnType<typeof uniform<'mat4', Matrix4>>,
): Node<'vec3'> {
  const out = rgb.toVar();
  If(hushField.w.greaterThan(0.001), () => {
    const off = getViewPosition(screenUV, depth.r, clip).xz.sub(hushField.xy).length().sub(hushField.z);
    const inside = smoothstep(0.12, -0.12, off).mul(hushField.w);
    const lum = rgb.dot(vec3(0.24, 0.62, 0.14));
    const cold = vec3(0.86, 0.94, 1.06).mul(lum.mul(1.12).add(lum.mul(lum).mul(0.5)));
    // blood keeps its colour, earth does not
    const red = smoothstep(0.3, 0.14, rgb.g.max(rgb.b).div(rgb.r.max(0.0001))).mul(smoothstep(0.004, 0.02, rgb.r));
    const lip = smoothstep(0.16, 0, off.abs()).mul(hushLip);
    out.assign(mix(rgb, mix(cold, rgb.mul(1.25), red), inside).add(vec3(0.75, 0.012, 0.03).mul(lip)));
  });
  return out;
}
