// Post pipeline: MSAA scene pass, bloom, colour grade (saturation, split tint, vignette, grain), then tone mapping.
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { dot, Fn, fract, length, max, mix, pass, screenUV, sin, smoothstep, vec2, vec3, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';

export interface GradeOpts {
  /** seconds (grain changes every frame) */
  time: THREE.Node<'float'>;
  /** bloom strength, radius, threshold */
  bloom?: readonly [number, number, number];
  saturation?: number;
  /** brightness left in the corners, 0..1 */
  vignette?: number;
  grain?: number;
  /** cool shadows / warm highlights (default on) */
  splitTint?: boolean;
  samples?: number;
}

/** A post pipeline whose `compile()` builds its scene pass's pipelines in parallel (`warmUp` target). */
export type GradedPipeline = THREE.RenderPipeline & { compile(): Promise<void> };

/** Scene -> bloom -> grade -> the pipeline's output transform (tone mapping / sRGB). Call `.render()` per frame. */
export function gradedPipeline(
  renderer: THREE.WebGPURenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  o: GradeOpts,
): GradedPipeline {
  const [bs, br, bt] = o.bloom ?? [0.5, 0.5, 0.92];
  const sat = o.saturation ?? 1.12;
  const corner = o.vignette ?? 0.4;
  const grainAmt = o.grain ?? 0.008;
  const tintOn = o.splitTint ?? true;
  const grade = Fn(([src]: [THREE.Node<'vec4'>]) => {
    const lum = dot(src.rgb, vec3(0.2126, 0.7152, 0.0722));
    const s = max(mix(vec3(lum), src.rgb, sat), 0);
    const warm = mix(vec3(0.9, 1.0, 1.14), vec3(1.1, 1.0, 0.88), smoothstep(0.02, 0.7, lum));
    const tint = tintOn ? warm : vec3(1);
    const r = length(screenUV.sub(0.5).mul(vec2(1.15, 1.0)));
    const vig = mix(corner, 1.0, smoothstep(0.9, 0.25, r));
    const seed = screenUV.mul(vec2(1913, 1087)).add(fract(o.time).mul(61));
    const grain = fract(sin(dot(seed, vec2(12.9898, 78.233))).mul(43758.5453));
    return vec4(max(s.mul(tint).mul(vig).add(grain.sub(0.5).mul(grainAmt)), 0), src.a);
  });
  const scenePass = pass(scene, camera, { samples: o.samples ?? 4 });
  const color = scenePass.getTextureNode('output');
  const glow = bloom(color, bs, br, bt);
  const compile = (): Promise<void> => scenePass.compileAsync(renderer);
  return Object.assign(new THREE.RenderPipeline(renderer, grade(color.add(glow))), { compile });
}
