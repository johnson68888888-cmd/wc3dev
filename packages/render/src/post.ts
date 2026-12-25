// Post pipeline: MSAA scene pass, optional half-res GTAO and bloom (one blur kernel), colour grade (saturation, split
// tint, vignette, grain), then tone mapping. Every on/off combination is its own prebuilt pipeline, so switching never
// compiles.
import BloomNode from 'three/addons/tsl/display/BloomNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import {
  dot,
  Fn,
  fract,
  length,
  max,
  mix,
  nodeObject,
  pass,
  screenUV,
  sin,
  smoothstep,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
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
  /** Optional colour treatment inside the existing grade, with the resolved colour and depth. */
  finish?: (rgb: THREE.Node<'vec3'>, sceneColor: THREE.TextureNode, depth: THREE.TextureNode) => THREE.Node<'vec3'>;
  /** every ao / bloom combination the game will `set` (built, and compiled by `renderAll`); the first is current */
  variants?: readonly PostFlags[];
}

/** The optional post effects: switched per quality level, each combination is a prebuilt pipeline. */
export interface PostFlags {
  /** depth-only GTAO at half resolution, multiplied into the scene colour */
  ao: boolean;
  bloom: boolean;
}

export interface GradedPost {
  /** Selects the pipeline `render` draws (no compile: every variant is built by `renderAll`). */
  set(flags: PostFlags): void;
  render(): void;
  /** Draws every variant once, for `warmUp`: all their pipelines compile behind the loading screen. */
  renderAll(): void;
}

/** Gaussian taps of every bloom mip (three uses 6..22, one shader each); one size shares a single blur pipeline. */
const BLUR_RADIUS = 10;

/** three's bloom with one blur kernel for all five mips: each mip is half the last, so the glow still widens. */
class SharedBlurBloom extends BloomNode {
  _getSeparableBlurMaterial(ctx: unknown, _radius: number): THREE.NodeMaterial {
    const base = BloomNode.prototype as unknown as {
      _getSeparableBlurMaterial(c: unknown, r: number): THREE.NodeMaterial;
    };
    return base._getSeparableBlurMaterial.call(this, ctx, BLUR_RADIUS);
  }
}

const bloom = (c: THREE.Node<'vec4'>, s: number, r: number, t: number): BloomNode =>
  new SharedBlurBloom(nodeObject(c), s, r, t);

function withAo(color: THREE.Node<'vec4'>, depth: THREE.Node, camera: THREE.Camera): THREE.Node<'vec4'> {
  const g = ao(depth, null as unknown as THREE.Node, camera); // null normals: rebuilt from depth (types say non-null)
  g.resolutionScale = 0.5;
  // each variant sets it up again, which would throw its pipeline away and compile the same one once more
  const setup = g.setup.bind(g);
  let made: ReturnType<typeof setup> | undefined;
  g.setup = (builder) => {
    made ??= setup(builder);
    return made;
  };
  return color.mul(vec4(vec3(g.getTextureNode().r), 1));
}

/** Scene -> [GTAO] -> [bloom] -> grade -> the pipeline's output transform (tone mapping / sRGB). The variants share one
 *  scene pass; GTAO and bloom only run while the selected variant contains them. */
export function gradedPipeline(
  renderer: THREE.WebGPURenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  o: GradeOpts,
): GradedPost {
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
    const graded = max(s.mul(tint).mul(vig).add(grain.sub(0.5).mul(grainAmt)), 0);
    return vec4(o.finish ? o.finish(graded, scene0, scenePass.getTextureNode('depth')) : graded, src.a);
  });
  const list = o.variants ?? [{ ao: false, bloom: true }];
  const scenePass = pass(scene, camera, { samples: o.samples ?? 4 });
  const scene0 = scenePass.getTextureNode('output');
  const lit = list.some((f) => f.ao) ? withAo(scene0, scenePass.getTextureNode('depth'), camera) : scene0;
  const make = (f: PostFlags): THREE.RenderPipeline => {
    const color = f.ao ? lit : scene0;
    return new THREE.RenderPipeline(renderer, grade(f.bloom ? color.add(bloom(color, bs, br, bt)) : color));
  };
  const key = (f: PostFlags): string => `${f.ao ? 1 : 0}${f.bloom ? 1 : 0}`;
  const variants = new Map(list.map((f) => [key(f), make(f)]));
  let current = variants.get(key(list[0] as PostFlags)) as THREE.RenderPipeline;
  return {
    set: (f) => {
      const p = variants.get(key(f));
      if (!p) throw new Error(`post variant ${key(f)} was not built (GradeOpts.variants)`);
      current = p;
    },
    render: () => current.render(),
    renderAll: () => {
      for (const p of variants.values()) p.render();
    },
  };
}
