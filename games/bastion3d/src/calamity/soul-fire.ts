// What burns inside the eclipsed god: the crystal in his chest, whose fire licks up between his ribs, and his eyes,
// each drawing a thin flame behind it. They hang on his own bones; their far ends come after him as he moves.
import { fbm, snoise } from '@wc3dev/render';
import {
  Discard,
  Fn,
  float,
  mix,
  normalView,
  positionGeometry,
  positionViewDirection,
  smoothstep,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import * as T from 'three/webgpu';
import { GU } from '../render/uniforms.ts';
import type { Brood } from './brood.ts';
import { NIGHT_VIOLET } from './crags.ts';

type F = T.Node<'float'>;
type V = T.Node<'vec3'>;
type Spot = readonly [number, number, number];
/** Metres of the model as it was bound: the middle of the crystal, half its height, his left eye, and the two bones. */
const HEART = { at: [1.45, 10.25, 0], half: 0.9, wide: 0.34, bone: [0.595, 10.2, 0] } as const;
const EYE = { at: [1.36, 12.52, 0.235], bone: [0.51, 11.747, 0] } as const;
/** How fast the flames catch up, per second; how far they may lag, and a jump, in metres. */
const [CATCHES, LAGS, JUMP] = [9, 1.5, 12];

/** Deep violet, lilac, and nearly white. */
const soulFire = (k: F): V =>
  mix(
    mix(vec3(0.2, 0.03, 0.55), vec3(0.95, 0.36, 1.75), smoothstep(0, 0.45, k)),
    vec3(2, 1.6, 2.3),
    smoothstep(0.45, 1, k),
  );
/** Light of the crystal and the eyes in his skin; `violet` tells their paint from the bronze round them. */
export function soulGlow(violet: F, glow: F): V {
  const [p, t] = [positionGeometry, GU.uTime];
  const from = p.sub(vec3(...HEART.at)).div(vec3(0.5, HEART.half * 1.15, HEART.wide));
  const heart = smoothstep(1.25, 0.75, from.length());
  // it is brightest deep inside, and slow waves climb through it
  const wave = fbm(vec3(p.z.mul(2.2), p.y.mul(1.5).sub(t.mul(0.9)), p.x.mul(2.2)))
    .mul(0.5)
    .add(0.5);
  const deep = normalView.dot(positionViewDirection).abs().min(1);
  const k = deep.mul(0.55).add(wave.mul(0.6)).sub(0.1);
  const eye = p.sub(vec3(EYE.at[0], EYE.at[1], 0)).sub(vec3(0, 0, p.z.sign().mul(EYE.at[2])));
  // slits that rise outwards: wide along, narrow across
  const out = eye.z.mul(p.z.sign());
  const slit = vec2(out.div(0.2), eye.y.sub(out.mul(0.5)).div(0.075)).length();
  const eyes = smoothstep(1.15, 0.55, slit).mul(smoothstep(0.5, 0.3, eye.x.abs()));
  const paint = smoothstep(0, 0.35, violet);
  return soulFire(k)
    .mul(heart)
    .mul(paint.mul(0.85).add(0.15))
    .add(vec3(2.6, 1.9, 3.2).mul(eyes).mul(paint.mul(0.8).add(0.2)))
    .mul(glow.mul(0.4).add(0.45));
}
/** Curved flaps round an axis; `uv`: across, and along the flame 0..1. `way` at its end, `wide` at its foot. */
function flame(foot: Spot, way: Spot, wide: number, flaps: number): T.BufferGeometry {
  const [across, along] = [8, 14];
  const [at, uvs, index]: number[][] = [[], [], []];
  const up = new T.Vector3(...way).normalize();
  const side = new T.Vector3(0, 0, 1).addScaledVector(up, -up.z).normalize();
  const other = new T.Vector3().crossVectors(up, side);
  for (let f = 0; f < flaps; f++) {
    const [c, s] = [Math.cos((f / flaps) * Math.PI), Math.sin((f / flaps) * Math.PI)];
    for (let n = 0; n < (along + 1) * (across + 1); n++) {
      const [u, v] = [(n % (across + 1)) / across, Math.floor(n / (across + 1)) / along];
      const r = (u - 0.5) * 2 * wide * (1 - 0.75 * v);
      for (const k of [0, 1, 2] as const) {
        const over = side.getComponent(k) * c + other.getComponent(k) * s;
        at.push(foot[k] + way[k] * v + over * r);
      }
      uvs.push(u, v);
      if (u < 1 && v < 1) {
        const a = f * (along + 1) * (across + 1) + n;
        index.push(a, a + 1, a + across + 1, a + 1, a + across + 2, a + across + 1);
      }
    }
  }
  const geo = new T.BufferGeometry().setIndex(index);
  geo.setAttribute('position', new T.Float32BufferAttribute(at, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  return geo;
}
/** Torn flame; `burn` how much of it there is 0..1.5, `sway` how far its end lags. */
function flameInk(burn: F, sway: V, fine: number, seed: number): T.Material {
  const m = new T.MeshBasicNodeMaterial({ side: T.DoubleSide, fog: false });
  const [p, t] = [positionGeometry, GU.uTime];
  const [u, v] = [uv().x.mul(2).sub(1), uv().y];
  const sways = snoise(vec3(v.mul(1.6).sub(t.mul(1.5)), seed, t.mul(0.5)));
  const curls = snoise(vec3(v.mul(3).sub(t.mul(2.6)), seed + 4, 1));
  m.positionNode = p.add(sway.mul(v.mul(v))).add(
    vec3(curls.mul(0.12), 0, sways.mul(0.3))
      .mul(v)
      .mul(1.6 / fine),
  );
  m.colorNode = Fn(() => {
    const q = vec3(u.mul(1.1), v.mul(2.4).sub(t.mul(2)), p.x.mul(0.6).add(seed));
    const torn = fbm(q)
      .mul(0.6)
      .add(snoise(q.mul(vec3(2.4, 1.6, 1))).mul(0.24));
    // it grows out of the crystal in points, without a hem
    const foot = smoothstep(0.3, 0, v.add(u.mul(u).mul(-0.12)));
    const thin = v.mul(0.85).add(foot.mul(1.15)).add(u.mul(u).mul(0.55)).add(float(1).sub(burn).mul(0.8));
    const left = torn.add(0.58).sub(thin);
    Discard(left.lessThan(0));
    return vec4(soulFire(smoothstep(0, 0.6, left).sub(v.mul(0.25))).mul(0.85), 1);
  })();
  return m;
}
const less = (a: Spot, b: Spot): Spot => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

export class SoulFire {
  private readonly burn = uniform(0);
  private readonly sway = uniform(new T.Vector3());
  private readonly late = new T.Vector3();
  private readonly at = new T.Vector3();
  private readonly turn = new T.Quaternion();
  private readonly heart: T.Mesh;
  private readonly eyes: T.Mesh[] = [];

  /** `root`: his body, whose bones carry them. */
  constructor(root: T.Object3D) {
    const [x, y] = less(HEART.at, HEART.bone);
    this.heart = this.hang(root, 'Chest', flame([x + 0.12, y - 0.25, 0], [0.3, 1.75, 0], 0.4, 3), 1, 0);
    for (const side of [1, -1]) {
      const [ex, ey, ez] = less([EYE.at[0], EYE.at[1], EYE.at[2] * side], EYE.bone);
      const geo = flame([ex + 0.05, ey, ez], [-0.55, 0.75, 1.15 * side], 0.13, 2);
      this.eyes.push(this.hang(root, 'Head', geo, 2, 7 * side));
    }
  }
  private hang(root: T.Object3D, bone: string, geo: T.BufferGeometry, fine: number, seed: number): T.Mesh {
    const mesh = new T.Mesh(geo, flameInk(this.burn, this.sway, fine, seed));
    mesh.frustumCulled = false;
    const on = root.getObjectByName(bone);
    if (!on) throw Error(`No bone ${bone}`);
    on.add(mesh);
    return mesh;
  }
  /** `burn`: how much of it burns, 1 as a rule. */
  follow(burn: number, dt: number): void {
    this.burn.value = burn;
    for (const o of [this.heart, ...this.eyes]) o.visible = burn > 0.02;
    if (dt <= 0) return;
    const { at, late, sway, turn, heart } = this;
    at.setFromMatrixPosition(heart.matrixWorld);
    if (late.distanceTo(at) > JUMP) late.copy(at);
    late.lerp(at, 1 - Math.exp(-dt * CATCHES));
    heart.getWorldQuaternion(turn).invert();
    sway.value.copy(late).sub(at).applyQuaternion(turn).clampLength(0, LAGS);
  }
  /** The light round them, so that they are seen from afar. */
  shine(s: Brood): void {
    const burn = this.burn.value;
    if (burn < 0.05) return;
    const { at } = this;
    const lit = (mesh: T.Mesh, of: Spot, bone: Spot, size: number, power: number): void => {
      at.set(...less(of, bone)).applyMatrix4(mesh.matrixWorld);
      s.air.glow(at.x, at.y, at.z, size, NIGHT_VIOLET, power * burn);
    };
    lit(this.heart, [HEART.at[0] + 0.5, HEART.at[1], 0], HEART.bone, 2.1, 0.42);
    this.eyes.forEach((eye, k) => {
      lit(eye, [EYE.at[0] + 0.15, EYE.at[1], EYE.at[2] * (k ? -1 : 1)], EYE.bone, 0.5, 0.2);
    });
  }
}
