// oneBlend: glowing and covering effects of one kind share a pipeline (the blend mode is part of a pipeline, so two
// modes would compile the same shader twice).
import { output, uniform, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';

/** Draws `m` as `blending` (additive or normal) asks, with one GPU blend for both: the colour comes premultiplied
 *  (after fog) and is added, and a uniform says whether its alpha also hides what is behind. */
export function oneBlend(m: THREE.NodeMaterial, blending: THREE.Blending): void {
  m.premultipliedAlpha = true;
  m.outputNode = vec4(output.rgb, output.a.mul(uniform(blending === THREE.AdditiveBlending ? 0 : 1)));
}
