// The Thornwood's shared effect pools: one capped instanced draw per layer, refilled every frame by the crowned stag
// (in the model lab by every forest actor and building), the forest floor's marks, thrown clods, the Tripo pieces and
// a few lights.
import { uniform, vec3 } from 'three/tsl';
import * as T from 'three/webgpu';
import { type CardPool, faceCamera } from '../fx/cards.ts';
import { Crescents } from '../fx/crescents.ts';
import { dice } from '../fx/dice.ts';
import { HotRock } from '../fx/hot-rock.ts';
import { Melt } from '../fx/melt.ts';
import { camera } from '../render/render.ts';
import { groundY } from '../world/heights.ts';
import { WoodlandGround } from './woodland-ground.ts';
import { bloodEdge, bloodSkin, type WoodLayer, WoodlandInk } from './woodland-ink.ts';
import { bloodied, type ThornPiece } from './woodland-props.ts';

export type Rgb = readonly [number, number, number];
/** One frame of an actor: effect clock, its step, whether the clock jumped, and where its attack stands. */
export type Moment = {
  t: number;
  dt: number;
  jump: boolean;
  /** Attack clip phase 0..1, or -1 while not attacking. */
  phase: number;
  /** Attack clip seconds. */
  duration: number;
  /** Seconds into the actor's skill cast, or -1. */
  cast: number;
  /** Which of its `labCast` skills that is. */
  skill: number;
  /** The practice target stands at `aim`. */
  target: boolean;
  /** Where the blow lands, world. */
  aim: T.Vector3;
  /** How far the camera is, metres; small detail drops out past `FAR`. */
  view: number;
};

const CAPS: Record<WoodLayer, [number, number]> = {
  dust: [320, 4],
  miasma: [110, 4],
  vapour: [140, 5],
  leaf: [320, 5],
  drop: [560, 5],
  streak: [80, 6],
  ribbon: [160, 6],
  spark: [560, 6],
};
const LIGHTS = 3;
const fall = new T.Vector3();
const near = new T.Vector3();

/** Slides a low puff towards the camera until its card no longer cuts into the ground, which would show as a straight
 *  edge. It keeps its place on the screen. */
function clear(p: T.Vector3, size: number): T.Vector3 {
  near.copy(p);
  const sunk = groundY(p.x, p.z) + 0.45 * size * Math.max(0, camera.matrixWorld.elements[5]) - p.y;
  if (sunk <= 0) return near;
  fall.copy(camera.position).sub(p).normalize();
  return near.addScaledVector(fall, Math.min(size, sunk / Math.max(0.2, fall.y)));
}

export class WoodlandFx<P extends string = ThornPiece> {
  readonly time = uniform(0);
  readonly group = new T.Group();
  readonly ground: WoodlandGround;
  readonly clods = new HotRock({
    max: 300,
    shade: 0.42,
    tinted: false,
    piece: 'scree',
    dress: (mat, wet) => bloodied(mat, wet, vec3(1.15, 0.8, 0.52)),
  });
  /** Blood with a body: waves, domes and heavy gobs; and the blades it hardens into. */
  readonly gore = new Melt(this.time, 14, 280, bloodSkin);
  readonly blades = new Crescents(this.time, 6, bloodEdge);
  /** The Tripo pieces, one instanced draw each. */
  readonly props: Readonly<Record<P, HotRock>>;
  private readonly pools: Record<WoodLayer, CardPool>;
  /** Set every frame, not in the scene: the lab adds them, a match copies them onto its own pooled lights. */
  readonly lights = Array.from({ length: LIGHTS }, () => new T.PointLight(0xffffff, 0, 6, 1.6));
  private lit = 0;
  /** Meshes an actor shows only while it draws them (the hunter's bolt): hidden again every frame. */
  private readonly held: T.Object3D[] = [];
  last = -1;

  constructor(props: Readonly<Record<P, HotRock>>) {
    this.props = props;
    const ink = new WoodlandInk(this.time);
    this.ground = new WoodlandGround(this.time);
    this.pools = Object.fromEntries(
      (Object.keys(CAPS) as WoodLayer[]).map((k) => [k, ink.pool(k, CAPS[k][0], CAPS[k][1])]),
    ) as Record<WoodLayer, CardPool>;
    this.group.add(this.ground.mesh, this.clods.mesh, this.gore.group, this.blades.mesh);
    for (const p of Object.values<HotRock>(this.props)) this.group.add(p.mesh);
    for (const p of Object.values(this.pools)) this.group.add(p.mesh);
  }

  /** Before the actors draw. Returns true when the clock jumped (scrub, loop, reset): histories start afresh. */
  begin(t: number, dt: number, x: number, z: number): boolean {
    const jump = t < this.last - 1e-4 || t - this.last > 0.5;
    if (jump) this.ground.field.clear();
    this.last = t;
    this.time.value = t;
    this.ground.centre(x, z);
    this.ground.step(jump ? 0 : dt);
    faceCamera();
    this.lit = 0;
    for (const l of this.lights) l.intensity = 0;
    for (const o of this.held) o.visible = false;
    return jump;
  }

  end(): void {
    for (const p of Object.values(this.pools)) p.end();
    this.clods.end();
    this.gore.end();
    this.blades.end();
    for (const p of Object.values<HotRock>(this.props)) p.end();
  }

  /** Keeps `o` in the effects group, shown only on frames its owner draws it. */
  hold(o: T.Object3D): void {
    if (o.parent === this.group) return;
    this.held.push(o);
    this.group.add(o);
  }

  /** Lends the next pooled light to (x, y, z) for this frame; the light count never changes. */
  light(p: T.Vector3, color: number, intensity: number, distance: number): void {
    const l = this.lights[this.lit++];
    if (!l || intensity <= 0.01) return;
    l.position.copy(p);
    l.color.setHex(color);
    l.intensity = intensity;
    l.distance = distance;
  }

  /** A puff of `size` metres at age `u` 0..1, coloured `c`. */
  dust(p: T.Vector3, size: number, seed: number, u: number, c: Rgb = EARTH): void {
    if (u <= 0 || u >= 1) return;
    const at = clear(p, size);
    this.pools.dust.tint(c[0], c[1], c[2]).face(at.x, at.y, at.z, size, size, seed, u);
  }

  vapour(p: T.Vector3, size: number, seed: number, u: number, c: Rgb = BREATH): void {
    if (u > 0 && u < 1) this.pools.vapour.tint(c[0], c[1], c[2]).face(p.x, p.y, p.z, size, size, seed, u);
  }

  miasma(p: T.Vector3, size: number, seed: number, u: number, glow = 0.35): void {
    if (u <= 0 || u >= 1) return;
    const at = clear(p, size);
    this.pools.miasma.tint(glow, glow * 0.04, glow * 0.03).face(at.x, at.y, at.z, size, size, seed, u);
  }

  /** Light only: `c` scaled by `power`, `long` stretches it upright. */
  spark(p: T.Vector3, size: number, power: number, c: Rgb, long = 1): void {
    if (power > 0.01)
      this.pools.spark.tint(c[0] * power, c[1] * power, c[2] * power).face(p.x, p.y, p.z, size, size * long, 0, 0);
  }

  /** A stroke from `p` along unit `dir`, `length` long; `u` fades its tail, `c` its light and colour. */
  streak(p: T.Vector3, dir: T.Vector3, length: number, width: number, u: number, c: Rgb, seed = 0): void {
    if (u < 0 || u >= 1 || length < 0.01) return;
    this.pools.streak.tint(c[0], c[1], c[2]).along(p.x, p.y, p.z, width, length, dir, seed, u);
  }

  /** One joint of a trail from `p` along unit `dir`; `tail` and `head` are the ages 0..1 at its two ends. */
  ribbon(p: T.Vector3, dir: T.Vector3, length: number, width: number, tail: number, head: number, c: Rgb): void {
    this.pools.ribbon.tint(c[0], c[1], c[2]).along(p.x, p.y, p.z, width, length, dir, tail, head);
  }

  /** A leaf (even seed) or splinter (odd seed) of `size`, turned by `spin`; `fade` 0..1. */
  leaf(p: T.Vector3, size: number, seed: number, spin: number, fade: number, c: Rgb): void {
    if (fade >= 1) return;
    fall.set(Math.sin(spin), Math.cos(spin), Math.sin(spin * 0.7) * 0.6).normalize();
    this.pools.leaf.tint(c[0], c[1], c[2]).along(p.x, p.y, p.z, size * 0.55, size, fall, seed + 0.25, fade);
  }

  /** A liquid drop of `size` in its own colour `c`. */
  drop(p: T.Vector3, size: number, fade: number, c: Rgb): void {
    if (fade < 1) this.pools.drop.tint(c[0], c[1], c[2]).face(p.x, p.y, p.z, size, size, 0, fade);
  }

  /** A drop in flight, drawn out `long` times its `size` along unit `dir`. */
  fling(p: T.Vector3, dir: T.Vector3, size: number, long: number, c: Rgb): void {
    this.pools.drop.tint(c[0], c[1], c[2]).along(p.x, p.y, p.z, size, size * long, dir, 0, 0);
  }

  /** A clod or chip thrown from `o` at age `age`: piece `i` of a burst seeded `k`, `reach` metres, `up` metres high.
   *  It falls, rolls a little and sinks into the ground. `wet` 0..1 is the blood on it, `pool` its material. */
  toss(
    o: T.Vector3,
    i: number,
    k: number,
    age: number,
    reach: number,
    up: number,
    size: number,
    wet: number,
    pool: HotRock = this.clods,
  ): void {
    if (age < 0) return;
    const a = dice(i, k) * Math.PI * 2;
    const far = reach * (0.3 + 0.7 * dice(i, k + 1));
    const lift = up * (0.4 + 0.8 * dice(i, k + 2));
    const flight = 0.3 + Math.sqrt(lift) * 0.28;
    const t = Math.min(age, flight);
    const run = t / flight + (age > flight ? Math.min(0.15, (age - flight) * 0.35) : 0);
    const x = o.x + Math.cos(a) * far * run;
    const z = o.z + Math.sin(a) * far * run;
    const g = groundY(x, z);
    const s = size * (0.25 + 0.75 * dice(i, k + 3) ** 2.5) * Math.max(0, 1 - Math.max(0, age - flight - 1.4) / 1.2);
    const y = Math.max(g - s * 0.2, o.y + lift * 4 * (t / flight) * (1 - t / flight) + (g - o.y) * (t / flight));
    const turn = dice(i, k + 4) * 6 + t * 9;
    pool.push(x, y - Math.max(0, age - flight - 0.8) * s * 0.4, z, s, s * 0.7, s * 0.85, turn, turn * 0.6, 0.3, wet);
  }
}

export const EARTH: Rgb = [0.24, 0.19, 0.14];
const BREATH: Rgb = [0.62, 0.64, 0.66];
