// Everything that burns in the air round the mountain lord, in world metres: tongues, sparks, smoke, dust columns and
// rock. Ground fire stands on fixed spots of the canyon floor and lives off the heat field, so it never slides.
import { showInstances, uploadFirst } from '@wc3dev/render';
import { uniform } from 'three/tsl';
import * as T from 'three/webgpu';
import { camera } from '../render/render.ts';
import { groundY } from '../world/heights.ts';
import { FurnaceInk } from './caldera-ink.ts';
import { CalderaRock } from './caldera-rock.ts';
import { HeatField } from './heat-field.ts';
import { Scorch } from './scorch.ts';

/** Metres between the spots ground fire can stand on, and how far out they are looked for. */
const GRID = 1.05;
const REACH = 17;
/** Ground colder than this carries no flame. */
const CATCH = 0.5;

/** A fixed pseudo-random number in [0, 1) for item `i` of kind `k`. */
export function dice(i: number, k: number): number {
  let h = Math.imul(i | 0, 374761393) ^ Math.imul(k | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

class Pool {
  readonly mesh: T.InstancedMesh;
  private readonly seeds: T.InstancedBufferAttribute;
  private readonly tints: T.InstancedBufferAttribute;
  private n = 0;

  constructor(mesh: T.InstancedMesh) {
    this.mesh = mesh;
    this.seeds = mesh.geometry.getAttribute('aSeed') as T.InstancedBufferAttribute;
    this.tints = mesh.geometry.getAttribute('aTint') as T.InstancedBufferAttribute;
    showInstances(mesh, 0);
  }

  /** Next matrix offset, or -1 when the pool is full. */
  next(seed: number, age: number, r = 0, g = 0, b = 0): number {
    if (this.n >= this.seeds.count) return -1;
    this.seeds.setXY(this.n, seed, age);
    this.tints.setXYZ(this.n, r, g, b);
    return this.n++ * 16;
  }

  end(): void {
    showInstances(this.mesh, this.n);
    uploadFirst(this.seeds, this.n * 2);
    uploadFirst(this.tints, this.n * 3);
    this.n = 0;
  }
}

const right = new T.Vector3();
const up = new T.Vector3();
const axis = new T.Vector3();
const view = new T.Vector3();

export class CalderaFire {
  readonly time = uniform(0);
  readonly field = new HeatField();
  readonly rock = new CalderaRock();
  readonly group = new T.Group();
  readonly scorch: Scorch;
  /** The last point `at` found. */
  readonly spot = new T.Vector3();
  yaw = 0;
  private readonly flames: Pool;
  private readonly hearths: Pool;
  private readonly smokes: Pool;
  private readonly sparks: Pool;
  private readonly plumes: Pool;
  private readonly home = new T.Vector3();

  constructor() {
    const ink = new FurnaceInk(this.time);
    this.scorch = new Scorch(this.field, this.time);
    this.plumes = new Pool(ink.pool('plume', 72, 3));
    this.smokes = new Pool(ink.pool('smoke', 120, 4));
    this.hearths = new Pool(ink.pool('hearth', 360, 5));
    this.flames = new Pool(ink.pool('flame', 300, 5));
    this.sparks = new Pool(ink.pool('spark', 420, 6));
    this.group.add(this.scorch.mesh, this.rock.mesh);
    for (const p of [this.plumes, this.smokes, this.hearths, this.flames, this.sparks]) this.group.add(p.mesh);
  }

  begin(home: T.Vector3, yaw: number, t: number): void {
    this.home.copy(home);
    this.yaw = yaw;
    this.time.value = t;
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    up.setFromMatrixColumn(camera.matrixWorld, 1);
  }

  /** The ground `x` metres to the lord's left and `z` ahead of him, in `spot`. */
  at(x: number, z: number): T.Vector3 {
    const c = Math.cos(this.yaw);
    const s = Math.sin(this.yaw);
    const wx = this.home.x + x * c + z * s;
    const wz = this.home.z + z * c - x * s;
    return this.spot.set(wx, groundY(wx, wz), wz);
  }

  /** A tongue from (x, y, z), `h` tall and `w` wide; it leans into view a little, or streams along `along`. */
  flame(x: number, y: number, z: number, h: number, w: number, seed: number, heat: number, along?: T.Vector3): void {
    if (h < 0.06) return;
    const o = this.flames.next(seed, heat);
    if (o < 0) return;
    if (along) axis.copy(along);
    else axis.set(up.x * 0.42, 1 + up.y * 0.42, up.z * 0.42).normalize();
    this.card(this.flames.mesh, o, x, y, z, w, h);
  }

  /** A low bed of flame `w` wide with many tongues, up to `h` tall. */
  hearth(x: number, y: number, z: number, h: number, w: number, seed: number, heat: number): void {
    if (h < 0.08) return;
    const o = this.hearths.next(seed, heat);
    if (o < 0) return;
    axis.set(up.x * 0.42, 1 + up.y * 0.42, up.z * 0.42).normalize();
    this.card(this.hearths.mesh, o, x, y, z, w, h);
  }

  /** A dust column standing on the ground; `u` 0..1 is its age. */
  plume(x: number, y: number, z: number, h: number, w: number, seed: number, u: number): void {
    if (u <= 0 || u >= 1) return;
    const o = this.plumes.next(seed, u);
    if (o < 0) return;
    axis.set(up.x * 0.5, 1 + up.y * 0.5, up.z * 0.5).normalize();
    this.card(this.plumes.mesh, o, x, y, z, w, h);
  }

  /** Card standing on (x, y, z) along `axis`, turned about it to face the camera. */
  private card(mesh: T.InstancedMesh, o: number, x: number, y: number, z: number, w: number, h: number): void {
    view.set(camera.position.x - x, camera.position.y - y, camera.position.z - z);
    view.crossVectors(axis, view).normalize();
    write(mesh.instanceMatrix.array, o, x, y, z, view, w, axis, h);
  }

  smoke(x: number, y: number, z: number, size: number, seed: number, u: number): void {
    if (u <= 0 || u >= 1) return;
    const o = this.smokes.next(seed, u);
    if (o >= 0) write(this.smokes.mesh.instanceMatrix.array, o, x, y, z, right, size, up, size);
  }

  /** A spark or soft light of `size` metres; `hot` 0..1 runs from deep red to gold, `long` stretches it upright. */
  spark(x: number, y: number, z: number, size: number, power: number, hot: number, long = 1): void {
    if (power <= 0.01) return;
    const o = this.sparks.next(0, 0, power * 1.5, power * (0.16 + 0.62 * hot), power * (0.012 + 0.2 * hot * hot));
    if (o >= 0) write(this.sparks.mesh.instanceMatrix.array, o, x, y, z, right, size, up, size * long);
  }

  /** Flames on every spot hot enough to carry one. They grow, gutter and go out where they stand. */
  groundFire(t: number): void {
    const { field, home } = this;
    const n = Math.ceil(REACH / GRID);
    const cx = Math.round(home.x / GRID);
    const cz = Math.round(home.z / GRID);
    for (let iz = cz - n; iz <= cz + n; iz++)
      for (let ix = cx - n; ix <= cx + n; ix++) {
        const k = ix * 911 + iz * 3571;
        const pick = dice(k, 1);
        if (pick > 0.8) continue;
        const x = (ix + (dice(k, 2) - 0.5) * 0.9) * GRID;
        const z = (iz + (dice(k, 3) - 0.5) * 0.9) * GRID;
        const heat = (field.at(x, z) - CATCH) / (1 - CATCH);
        if (heat <= 0.03) continue;
        const gust = 0.78 + 0.22 * Math.sin(t * (3.1 + pick * 2.3) + k);
        // it burns in drifting clumps, never as an even hedge
        const clump = 0.5 + 0.5 * Math.sin(x * 0.9 + t * 0.5) * Math.sin(z * 0.8 - t * 0.37);
        const h = heat * (0.7 + 1.9 * dice(k, 4) ** 2) * (0.3 + clump) * gust;
        const y = groundY(x, z);
        this.hearth(x, y - 0.2, z, 0.2 + h * 1.5, 0.9 + h * 0.75, dice(k, 5) * 40, 0.15 + 0.4 * heat);
        if (pick < 0.24) this.mote(x, y, z, t, k, heat);
      }
  }

  /** One spark rising again and again from a ground flame. */
  private mote(x: number, y: number, z: number, t: number, k: number, heat: number): void {
    const u = (t * (0.5 + 0.4 * dice(k, 6)) + dice(k, 7)) % 1;
    const a = k + u * 2.6;
    const r = 0.14 + 0.3 * u;
    this.spark(x + r * Math.cos(a), y + 0.3 + u * 1.9, z + r * Math.sin(a), 0.07, 2.4 * heat * (1 - u), 0.6, 1.7);
  }

  /** Fire clinging to a body `size` metres tall at world (x, z); `age` is the time since it last took damage. */
  burn(x: number, z: number, size: number, t: number, age: number): void {
    const spike = Math.max(0, 1 - age * 3.6);
    const y = groundY(x, z);
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4;
      const r = size * 0.2;
      const h = size * (0.42 + 0.16 * Math.sin(t * 6 + i * 2) + spike * 0.24);
      this.flame(x + r * Math.cos(a), y + (i % 3) * size * 0.2, z + r * Math.sin(a), h, h * 0.62, i * 4.27 + x, 0.5);
    }
    for (let i = 0; i < 4; i++) {
      const u = (t * 1.3 + i * 0.27) % 1;
      const a = i * 2.4 + t;
      const r = size * 0.22;
      this.spark(x + r * Math.cos(a), y + u * 1.3 * size, z + r * Math.sin(a), 0.07, (1 - u) * 2.4, 0.7, 1.8);
    }
  }

  end(): void {
    for (const p of [this.hearths, this.flames, this.smokes, this.sparks, this.plumes]) p.end();
    this.rock.end();
  }
}

/** Column-major card: x axis `a` × w, y axis `b` × h, at (x, y, z). */
function write(
  m: T.TypedArray,
  o: number,
  x: number,
  y: number,
  z: number,
  a: T.Vector3,
  w: number,
  b: T.Vector3,
  h: number,
): void {
  m[o] = a.x * w;
  m[o + 1] = a.y * w;
  m[o + 2] = a.z * w;
  m[o + 4] = b.x * h;
  m[o + 5] = b.y * h;
  m[o + 6] = b.z * h;
  m[o + 10] = 1;
  m[o + 12] = x;
  m[o + 13] = y;
  m[o + 14] = z;
  m[o + 15] = 1;
}
