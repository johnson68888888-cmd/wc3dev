// The god-body's solid pieces: the spikes he nails the ground with, the plates that burst off him, the shell his heart
// fires, and the sinews he pulls it all together by. Steel that has been through fire glows. Asked for anew each frame.
import { snoise } from '@wc3dev/render';
import {
  atan,
  attribute,
  mix,
  normalView,
  positionGeometry,
  positionViewDirection,
  smoothstep,
  texture,
  uv,
  vec3,
  vec4,
} from 'three/tsl';
import * as T from 'three/webgpu';
import { CardPool } from '../fx/cards.ts';
import type { Tint } from '../fx/fire-stage.ts';
import { GU } from '../render/uniforms.ts';
import { UP } from '../sky/relic-shape.ts';
import { relicPiece } from '../sky/relics.ts';
import { type Point, pieceOf } from './blood-solids.ts';
import { RunPool } from './run-pool.ts';
import { coverInk } from './sun-ink.ts';

type F = T.Node<'float'>;
/** Iron at heat `k` 0..1.5: dull red, orange, and nearly white. */
export const ironGlow = (k: F): T.Node<'vec3'> =>
  mix(
    mix(vec3(0), vec3(0.75, 0.06, 0.008), smoothstep(0.02, 0.35, k)),
    mix(vec3(2.1, 0.5, 0.06), vec3(2.9, 1.9, 0.95), smoothstep(0.9, 1.5, k)),
    smoothstep(0.3, 0.95, k),
  );
/** As painted, and hot by `aRun`.x: the edges cool first, scale lies on it in flakes. */
function forged(src: T.MeshStandardMaterial, cold = true): T.Material {
  const m = new T.MeshStandardNodeMaterial({ side: T.DoubleSide });
  const { map, normalMap, roughnessMap, metalnessMap } = src;
  Object.assign(m, { map, normalMap, roughnessMap, metalnessMap, metalness: 0.45 });
  if (!map) return m;
  const own = texture(map).rgb;
  const heat = attribute<'vec4'>('aRun', 'vec4').x;
  // black scale in patches, and the fire in the cracks between them
  const patch = snoise(positionGeometry.mul(7)).abs();
  const fine = snoise(positionGeometry.mul(23)).mul(0.12);
  const cracks = smoothstep(0.34, 0, patch.add(fine));
  const deep = normalView.dot(positionViewDirection).abs().min(1).mul(0.3).add(0.78);
  const lum = own.dot(vec3(0.3, 0.5, 0.2));
  m.colorNode = mix(own, vec3(0.035, 0.028, 0.026), smoothstep(0, 0.2, heat).mul(0.86));
  const fire = ironGlow(heat.mul(deep).mul(cracks.mul(0.85).add(0.36).add(fine))).mul(lum.mul(1.1).add(0.3));
  m.emissiveNode = fire;
  if (cold) m.emissiveNode = fire.add(vec3(0.25, 0.9, 1.9).mul(smoothstep(0.12, 0.35, own.b.sub(own.r))));
  return m;
}
/** Twisted red fibres, wet; `aRun`: how hard they are pulled 0..1, and their seed. */
function sinew(): T.Material {
  const m = new T.MeshStandardNodeMaterial({ roughness: 0.38, metalness: 0 });
  const run = attribute<'vec4'>('aRun', 'vec4');
  const p = positionGeometry;
  const turn = atan(p.x, p.z);
  const strand = turn.mul(4).add(p.y.mul(38)).add(run.y).sin().mul(0.5).add(0.5);
  const beat = p.y.mul(9).sub(GU.uTime.mul(11)).add(run.y).sin().mul(0.5).add(0.5);
  m.colorNode = mix(vec3(0.05, 0.004, 0.005), vec3(0.42, 0.03, 0.025), strand);
  m.emissiveNode = vec3(0.75, 0.05, 0.012)
    .mul(strand.mul(beat.mul(beat).mul(0.5).add(0.1)))
    .mul(run.x.add(0.15));
  return m;
}
/** A cord one metre long, thick where it holds on. */
function cord(): T.BufferGeometry {
  const geo = new T.CylinderGeometry(0.5, 0.5, 1, 9, 14, true);
  const at = geo.getAttribute('position');
  for (let i = 0; i < at.count; i++) {
    const h = Math.abs(at.getY(i)) * 2;
    const w = 0.5 + 0.9 * h ** 4;
    at.setXYZ(i, at.getX(i) * w, at.getY(i), at.getZ(i) * w);
  }
  geo.computeVertexNormals();
  return geo;
}
/** A streak of light, whitest at its head; `aSeed` is not needed. */
function streakInk(): T.Material {
  const m = coverInk();
  m.blending = T.AdditiveBlending;
  const [u, v] = [uv().x.sub(0.5).abs().mul(2), uv().y];
  const body = smoothstep(1, 0.1, u)
    .mul(smoothstep(0, 0.75, v))
    .mul(smoothstep(1, 0.9, v));
  m.colorNode = vec4(attribute<'vec3'>('aTint', 'vec3').mul(body.mul(2.4)), body);
  return m;
}
export class IronWorks {
  readonly group = new T.Group();
  private readonly spikes = this.make('ramSpike', 12);
  private readonly plates = this.make('shedPlate', 96);
  private readonly slugs = this.make('boneSlug', 2);
  private readonly cords = new RunPool(cord(), sinew(), 60, true);
  private readonly streaks = new CardPool(streakInk(), 900, 7, true);
  private readonly wheels = this.wheelPool();
  private readonly all = [this.spikes, this.plates, this.slugs, this.cords, this.wheels];
  private readonly m = new T.Matrix4();
  private readonly q = new T.Quaternion();
  private readonly spin = new T.Quaternion();
  private readonly at = new T.Vector3();
  private readonly size = new T.Vector3();
  private readonly way = new T.Vector3();

  constructor() {
    for (const p of this.all) {
      p.mesh.castShadow = p.mesh.receiveShadow = true;
      this.group.add(p.mesh);
    }
    this.group.add(this.streaks.mesh);
  }
  private make(name: string, max: number): RunPool {
    const { geo, mat } = pieceOf(name);
    return new RunPool(geo, forged(mat), max, true);
  }
  private wheelPool(): RunPool {
    const { geo, mat } = relicPiece('cannonRing');
    return new RunPool(geo, forged(mat, false), 2, true);
  }
  /** A great wheel that faces `yaw`, turned `turn` about its hub. */
  wheel(p: Point, yaw: number, turn: number, size: number, heat: number): void {
    this.q.setFromAxisAngle(UP, yaw).multiply(this.spin.setFromAxisAngle(this.way.set(0, 0, 1), turn));
    this.m.compose(this.at.set(...p), this.q, this.size.setScalar(size));
    this.wheels.put(this.m, heat);
  }
  /** Its middle at `p`, its point along `way`. */
  spike(p: Point, way: Point, long: number, spin: number, heat: number): void {
    // modelled point down
    this.along(this.spikes, p, [-way[0], -way[1], -way[2]], long, long * 1.15, spin, heat);
  }
  slug(p: Point, way: Point, long: number, spin: number, heat: number): void {
    this.along(this.slugs, p, way, long, long, spin, heat);
  }
  /** Its middle at `p`, turned by the angles about y, x and z; painted side ahead. */
  plate(p: Point, [yaw, pitch, roll]: Point, size: number, heat: number): void {
    if (size < 0.05) return;
    this.q
      .setFromAxisAngle(UP, yaw)
      .multiply(this.spin.setFromAxisAngle(this.way.set(1, 0, 0), pitch))
      .multiply(this.spin.setFromAxisAngle(this.way.set(0, 0, 1), roll));
    this.m.compose(this.at.set(...p), this.q, this.size.setScalar(size));
    this.plates.put(this.m, heat);
  }
  /** A sinew from a to b, `pull` 0..1 how taut. */
  cord(a: Point, b: Point, wide: number, pull: number, seed: number): void {
    const way: Point = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const long = Math.hypot(...way);
    if (long < 0.1 || wide < 0.02) return;
    const mid: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    this.along(this.cords, mid, way, long, wide, seed, pull, seed);
  }
  /** Fire drawn out from a to its head at b. */
  streak(a: Point, b: Point, wide: number, tint: Tint, seed: number): void {
    const way = this.way.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const long = way.length();
    if (long < 0.02 || wide < 0.01) return;
    const [x, y, z] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    this.streaks.tint(...tint).along(x, y, z, wide, long, way.divideScalar(long), seed, 0);
  }
  private along(pool: RunPool, p: Point, way: Point, long: number, wide: number, spin: number, a: number, b = 0): void {
    if (long < 0.05) return;
    this.q.setFromUnitVectors(UP, this.way.set(...way).normalize()).multiply(this.spin.setFromAxisAngle(UP, spin));
    this.m.compose(this.at.set(...p), this.q, this.size.set(wide, long, wide));
    pool.put(this.m, a, b);
  }
  end(): void {
    for (const p of this.all) p.end();
    this.streaks.end();
  }
}
