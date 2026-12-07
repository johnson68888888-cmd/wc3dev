// Falling weather (rain streaks, snowflakes): one instanced sprite batch whose positions come from the instance index
// and the time on the GPU; flakes stay put in the world and wrap around a box that follows the eye. No CPU per flake.
import {
  abs,
  float,
  fract,
  hash,
  instanceIndex,
  length,
  sin,
  smoothstep,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';

type Rgb = readonly [number, number, number];

/** Look of one kind of fall. */
export interface FallLook {
  /** most flakes / drops drawn at once (strength 1) */
  readonly n: number;
  /** falling volume around the centre: width (x), height (y), depth (z), m */
  readonly box: readonly [number, number, number];
  /** fall speed, m / s */
  readonly speed: number;
  /** sprite width and height, m (a tall sprite is a streak) */
  readonly size: readonly [number, number];
  readonly color: Rgb;
  readonly opacity: number;
  /** side-to-side drift, m (snow) */
  readonly sway?: number;
  /** steady drift along x and z, m / s */
  readonly wind?: readonly [number, number];
  /** soft round flake (true) or a streak fading towards its top (false) */
  readonly round?: boolean;
}

/** A fall batch: add `sprite` to the scene; move `centre` with the eye each frame; show(strength 0..1). */
export interface Fall {
  readonly sprite: THREE.Sprite;
  readonly centre: THREE.Vector3;
  show(strength: number): void;
}

export function weatherFall(look: FallLook, time: THREE.Node<'float'>): Fall {
  const centre = new THREE.Vector3();
  const uCentre = uniform(centre);
  const box = vec3(...look.box);
  const i = float(instanceIndex);
  // hash() takes the integer part: three distinct integer seeds per flake (fractional offsets would repeat x)
  const h = vec3(hash(i.mul(3)), hash(i.mul(3).add(1)), hash(i.mul(3).add(2)));
  const [wx, wz] = look.wind ?? [0, 0];
  const sway = sin(time.mul(1.3).add(h.x.mul(40))).mul(look.sway ?? 0);
  const drift = vec3(time.mul(wx).add(sway), time.mul(-look.speed), time.mul(wz));
  // world-anchored: each flake keeps its world spot and wraps inside the box around the centre
  const rel = fract(h.mul(box).add(drift).sub(uCentre).div(box).add(0.5)).sub(0.5);
  const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, fog: true });
  m.positionNode = uCentre.add(rel.mul(box));
  m.scaleNode = vec2(...look.size);
  const edge = smoothstep(0.5, 0.4, abs(rel.x))
    .mul(smoothstep(0.5, 0.4, abs(rel.z)))
    .mul(smoothstep(0.5, 0.35, rel.y));
  const p = uv().sub(0.5);
  const shape = look.round
    ? smoothstep(0.5, 0.15, length(p))
    : smoothstep(0.5, 0.2, abs(p.x)).mul(uv().y.oneMinus().add(0.15).min(1));
  m.colorNode = vec4(vec3(...look.color), shape.mul(edge).mul(look.opacity));
  const sprite = new THREE.Sprite(m);
  sprite.frustumCulled = false;
  sprite.visible = false;
  sprite.count = 0;
  return {
    sprite,
    centre,
    show(strength) {
      sprite.count = Math.round(look.n * Math.min(1, Math.max(0, strength)));
      sprite.visible = sprite.count > 0;
    },
  };
}
