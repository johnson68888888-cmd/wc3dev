// Everything that burns in the air round the mountain lord, in world metres: tongues, sparks, smoke, dust columns and
// rock. Ground fire stands on fixed spots of the canyon floor and lives off the heat field, so it never slides.
import { uniform } from 'three/tsl';
import * as T from 'three/webgpu';
import { type CardPool, dice, faceCamera } from '../fx/cards.ts';
import { HeatField } from '../fx/heat-field.ts';
import { HotRock } from '../fx/hot-rock.ts';
import { groundY } from '../world/heights.ts';
import { blaze, FurnaceInk } from './caldera-ink.ts';
import { Melt } from './melt.ts';
import { Scorch } from './scorch.ts';

/** Metres between the spots ground fire can stand on, and how far out they are looked for. */
const GRID = 1.05;
const REACH = 17;
/** Ground colder than this carries no flame. */
const CATCH = 0.5;

export class CalderaFire {
  readonly time = uniform(0);
  readonly field = new HeatField();
  readonly rock = new HotRock({ max: 260, shade: 0.62, tinted: false, glow: blaze });
  /** Thin slabs of the floor, flat along y and longest along x. */
  readonly crust = new HotRock({ max: 90, shade: 0.8, tinted: false, glow: blaze, piece: 'basalt' });
  readonly bomb = new HotRock({ max: 3, shade: 0.8, tinted: false, glow: blaze, piece: 'lavaBomb', great: true });
  readonly melt = new Melt(this.time, 14, 220);
  readonly group = new T.Group();
  readonly scorch: Scorch;
  /** The last point `at` found. */
  readonly spot = new T.Vector3();
  yaw = 0;
  /** 0..1: his fires are drawn in; flames shrink to nothing at 1. */
  hush = 0;
  private readonly flames: CardPool;
  private readonly hearths: CardPool;
  private readonly smokes: CardPool;
  private readonly sparks: CardPool;
  private readonly plumes: CardPool;
  private readonly home = new T.Vector3();

  constructor() {
    const ink = new FurnaceInk(this.time);
    this.scorch = new Scorch(this.field, this.time);
    this.plumes = ink.pool('plume', 72, 3);
    this.smokes = ink.pool('smoke', 120, 4);
    this.hearths = ink.pool('hearth', 360, 5);
    this.flames = ink.pool('flame', 300, 5);
    this.sparks = ink.pool('spark', 420, 6);
    this.group.add(this.scorch.mesh, this.rock.mesh, this.crust.mesh, this.bomb.mesh, this.melt.group);
    for (const p of [this.plumes, this.smokes, this.hearths, this.flames, this.sparks]) this.group.add(p.mesh);
  }

  /** `t` is the flames' clock; `hush` 0..1 draws them in. */
  begin(home: T.Vector3, yaw: number, t: number, hush = 0): void {
    this.hush = hush;
    this.home.copy(home);
    this.yaw = yaw;
    this.time.value = t;
    faceCamera();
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
    const tall = h * (1 - 0.94 * this.hush);
    if (tall < 0.06) return;
    if (along) this.flames.along(x, y, z, w, tall, along, seed, heat);
    else this.flames.stand(x, y, z, w, tall, 0.42, seed, heat);
  }

  /** A low bed of flame `w` wide with many tongues, up to `h` tall. */
  hearth(x: number, y: number, z: number, h: number, w: number, seed: number, heat: number): void {
    const tall = h * (1 - this.hush);
    if (tall >= 0.08) this.hearths.stand(x, y, z, w, tall, 0.42, seed, heat);
  }

  /** A dust column standing on the ground; `u` 0..1 is its age. */
  plume(x: number, y: number, z: number, h: number, w: number, seed: number, u: number): void {
    if (u > 0 && u < 1) this.plumes.stand(x, y, z, w, h, 0.5, seed, u);
  }

  smoke(x: number, y: number, z: number, size: number, seed: number, u: number): void {
    if (u > 0 && u < 1) this.smokes.face(x, y, z, size, size, seed, u);
  }

  /** A spark or soft light of `size` metres; `hot` 0..1 runs from deep red to gold, `long` stretches it upright. */
  spark(x: number, y: number, z: number, size: number, power: number, hot: number, long = 1): void {
    if (power <= 0.01) return;
    this.sparks.tint(power * 1.5, power * (0.16 + 0.62 * hot), power * (0.012 + 0.2 * hot * hot));
    this.sparks.face(x, y, z, size, size * long, 0, 0);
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
    for (const r of [this.rock, this.crust, this.bomb]) r.end();
    this.melt.end();
  }
}
