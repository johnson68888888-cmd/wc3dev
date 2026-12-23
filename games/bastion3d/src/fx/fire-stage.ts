// Everything that burns, breaks or blows about in a great cast, in world metres: tongues, sparks, smoke, dust, rock and
// liquid. Ground fire stands on fixed spots and lives off the heat field, so it never slides with the caster.
import { uniform } from 'three/tsl';
import * as T from 'three/webgpu';
import { groundY } from '../world/heights.ts';
import { airInk } from './air-ink.ts';
import { type CardPool, faceCamera } from './cards.ts';
import { dice } from './dice.ts';
import { HeatField } from './heat-field.ts';
import { HotRock, type RockLook } from './hot-rock.ts';

export type Tint = readonly [number, number, number];

/** Metres between the spots ground fire can stand on, and how far out they are looked for. */
const GRID = 1.05;
const REACH = 17;
/** Ground colder than this carries no flame. */
const CATCH = 0.5;

/**
 * Most loose rocks and slabs, how the seams of both glow, and the seconds heat, char and melt take to fall to a third.
 */
export interface StageLook {
  rock: number;
  crust: number;
  seams: Pick<RockLook, 'shade' | 'tinted'> & { glow: (k: T.Node<'float'>) => T.Node<'vec3'> };
  fade?: readonly [number, number, number];
}

export class FireStage {
  readonly time = uniform(0);
  readonly field: HeatField;
  readonly rock: HotRock;
  /** Thin slabs of the floor, flat along y and longest along x. */
  readonly crust: HotRock;
  readonly group = new T.Group();
  /** The last point `at` found. */
  readonly spot = new T.Vector3();
  yaw = 0;
  /** Height of the ground, for whoever has other metres than the world's. */
  heightAt = groundY;
  /** 0..1: the fire on the ground is drawn down and into him. */
  private ebb = 0;
  private readonly flames: CardPool;
  private readonly hearths: CardPool;
  private readonly smokes: CardPool;
  private readonly sparks: CardPool;
  private readonly plumes: CardPool;
  private readonly dusts: CardPool;
  private readonly home = new T.Vector3();

  constructor(look: StageLook) {
    const ink = airInk(this.time);
    this.field = new HeatField(look.fade);
    this.rock = new HotRock({ ...look.seams, max: look.rock });
    this.crust = new HotRock({ ...look.seams, max: look.crust, piece: 'basalt' });
    this.dusts = ink('mist', 260, 4);
    this.plumes = ink('plume', 72, 3);
    this.smokes = ink('smoke', 120, 4);
    this.hearths = ink('hearth', 360, 5);
    this.flames = ink('flame', 300, 5);
    this.sparks = ink('spark', 420, 6);
    this.group.add(this.rock.mesh, this.crust.mesh);
    for (const p of [this.plumes, this.dusts, this.smokes, this.hearths, this.flames, this.sparks])
      this.group.add(p.mesh);
  }

  /** `t` is the flames' clock; `ebb` 0..1 draws those on the ground in. */
  begin(home: T.Vector3, yaw: number, t: number, ebb = 0): void {
    this.ebb = ebb;
    this.home.copy(home);
    this.yaw = yaw;
    this.time.value = t;
    faceCamera();
  }

  /** Puts the next pieces round (x, z), facing `yaw`. */
  stand(x: number, z: number, yaw: number): void {
    this.home.set(x, 0, z);
    this.yaw = yaw;
  }

  /** The ground `x` metres to the caster's left and `z` ahead, in `spot`. */
  at(x: number, z: number): T.Vector3 {
    const c = Math.cos(this.yaw);
    const s = Math.sin(this.yaw);
    const wx = this.home.x + x * c + z * s;
    const wz = this.home.z + z * c - x * s;
    return this.spot.set(wx, this.heightAt(wx, wz), wz);
  }

  /** A tongue from (x, y, z), `h` tall and `w` wide; it leans into view a little, or streams along `along`. */
  flame(x: number, y: number, z: number, h: number, w: number, seed: number, heat: number, along?: T.Vector3): void {
    if (h < 0.06) return;
    if (along) this.flames.along(x, y, z, w, h, along, seed, heat);
    else this.flames.stand(x, y, z, w, h, 0.42, seed, heat);
  }

  /** A low bed of flame `w` wide with many tongues, up to `h` tall. */
  hearth(x: number, y: number, z: number, h: number, w: number, seed: number, heat: number): void {
    const tall = h * (1 - 0.7 * this.ebb);
    if (tall >= 0.08) this.hearths.stand(x, y, z, w, tall, 0.42, seed, heat);
  }

  /** A dust column standing on the ground; `u` 0..1 is its age. */
  plume(x: number, y: number, z: number, h: number, w: number, seed: number, u: number): void {
    if (u > 0 && u < 1) this.plumes.stand(x, y, z, w, h, 0.5, seed, u);
  }

  smoke(x: number, y: number, z: number, size: number, seed: number, u: number): void {
    if (u > 0 && u < 1) this.smokes.face(x, y, z, size, size, seed, u);
  }

  /** A rolling puff of `tint`ed dust or mist; `u` 0..1 is its age. */
  dust(x: number, y: number, z: number, size: number, seed: number, u: number, tint: Tint): void {
    if (u <= 0 || u >= 1) return;
    this.dusts.tint(tint[0], tint[1], tint[2]);
    this.dusts.face(x, y, z, size, size, seed, u);
  }

  /** A spark or soft light of `size` metres; `hot` 0..1 runs from deep red to gold, `long` stretches it upright. */
  spark(x: number, y: number, z: number, size: number, power: number, hot: number, long = 1): void {
    if (power <= 0.01) return;
    this.sparks.tint(power * 1.5, power * (0.16 + 0.62 * hot), power * (0.012 + 0.2 * hot * hot));
    this.sparks.face(x, y, z, size, size * long, 0, 0);
  }

  /** A soft light of any colour, `size` metres across. */
  light(x: number, y: number, z: number, size: number, tint: Tint, power: number): void {
    if (power <= 0.01) return;
    this.sparks.tint(tint[0] * power, tint[1] * power, tint[2] * power);
    this.sparks.face(x, y, z, size, size, 0, 0);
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
        const y = this.heightAt(x, z);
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

  end(): void {
    for (const p of [this.hearths, this.flames, this.smokes, this.sparks, this.plumes, this.dusts]) p.end();
    for (const r of [this.rock, this.crust]) r.end();
  }
}
