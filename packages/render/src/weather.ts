// Falling weather (rain streaks, snowflakes): one instanced sprite batch whose positions come from the instance index
// and the time on the GPU; flakes stay put in the world and wrap around a box that follows the eye. No CPU per flake.
import {
  abs,
  float,
  fract,
  hash,
  instanceIndex,
  length,
  mix,
  sin,
  smoothstep,
  uniform,
  uv,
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

/** The fall batch of every look: add `sprite` to the scene; move `centre` with the eye each frame; show(look, strength
 *  0..1) switches the look through uniforms, so rain and snow share one pipeline. */
export interface Fall {
  readonly sprite: THREE.Sprite;
  readonly centre: THREE.Vector3;
  show(look: FallLook | null, strength: number): void;
}

export function weatherFall(time: THREE.Node<'float'>): Fall {
  const centre = new THREE.Vector3();
  const uCentre = uniform(centre);
  const uBox = uniform(new THREE.Vector3(1, 1, 1));
  const uSpeed = uniform(0);
  const uSize = uniform(new THREE.Vector2());
  const uColor = uniform(new THREE.Vector3());
  const uOpacity = uniform(0);
  const uSway = uniform(0);
  const uWind = uniform(new THREE.Vector2());
  const uRound = uniform(0);
  const i = float(instanceIndex);
  // hash() takes the integer part: three distinct integer seeds per flake (fractional offsets would repeat x)
  const h = vec3(hash(i.mul(3)), hash(i.mul(3).add(1)), hash(i.mul(3).add(2)));
  const sway = sin(time.mul(1.3).add(h.x.mul(40))).mul(uSway);
  const drift = vec3(time.mul(uWind.x).add(sway), time.mul(uSpeed.negate()), time.mul(uWind.y));
  // world-anchored: each flake keeps its world spot and wraps inside the box around the centre
  const rel = fract(h.mul(uBox).add(drift).sub(uCentre).div(uBox).add(0.5)).sub(0.5);
  const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, fog: true });
  m.positionNode = uCentre.add(rel.mul(uBox));
  m.scaleNode = uSize;
  const edge = smoothstep(0.5, 0.4, abs(rel.x))
    .mul(smoothstep(0.5, 0.4, abs(rel.z)))
    .mul(smoothstep(0.5, 0.35, rel.y));
  const p = uv().sub(0.5);
  const round = smoothstep(0.5, 0.15, length(p));
  const streak = smoothstep(0.5, 0.2, abs(p.x)).mul(uv().y.oneMinus().add(0.15).min(1));
  m.colorNode = vec4(uColor, mix(streak, round, uRound).mul(edge).mul(uOpacity));
  const sprite = new THREE.Sprite(m);
  sprite.frustumCulled = false;
  sprite.visible = false;
  sprite.count = 0;
  return {
    sprite,
    centre,
    show(look, strength) {
      sprite.count = look ? Math.round(look.n * Math.min(1, Math.max(0, strength))) : 0;
      sprite.visible = sprite.count > 0;
      if (!look) return;
      uBox.value.set(...look.box);
      uSpeed.value = look.speed;
      uSize.value.set(...look.size);
      uColor.value.set(...look.color);
      uOpacity.value = look.opacity;
      uSway.value = look.sway ?? 0;
      uWind.value.set(...(look.wind ?? [0, 0]));
      uRound.value = look.round ? 1 : 0;
    },
  };
}
