// The effect layers of the calamities: the shared dust, rock and crust, and on top of them the matriarch's flesh, bile
// and blood, the emperor's finger bones and the ground he tears out.
import { uniform } from 'three/tsl';
import * as T from 'three/webgpu';
import { CardPool } from '../fx/cards.ts';
import { dice } from '../fx/dice.ts';
import type { Tint } from '../fx/fire-stage.ts';
import { Melt } from '../fx/melt.ts';
import { GU } from '../render/uniforms.ts';
import { vec4Dial } from '../sky/cosmos-ink.ts';
import { Tempest } from '../sky/storm.ts';
import { BloodWorks } from './blood-works.ts';
import { coronaMelt } from './corona-ink.ts';
import { FingerBones } from './finger-bones.ts';
import { graveMelt } from './grave-fire.ts';
import { BILE, ICHOR } from './ichor.ts';
import { IronWorks } from './iron-works.ts';
import { floorY } from './lens.ts';
import { floorHeight } from './lens-ink.ts';
import { gulletFloor, holeInk, poolInk } from './maw-ink.ts';
import { NightCut } from './night-cut.ts';
import { Obsidian } from './obsidian.ts';
import { Petals } from './petals.ts';
import { Rift } from './rift.ts';
import { Shades } from './shades.ts';
import { SunFire } from './sun-fire.ts';
import { grooveInk, TurfSlab } from './turf-slab.ts';

export const CLOD: Tint = [0.25, 0.19, 0.13];
export const OFFAL: Tint = [0.2, 0.022, 0.018];
export const FUME: Tint = [0.17, 0.17, 0.05];
/** Powder of old bone. */
export const BONE: Tint = [0.46, 0.4, 0.31];
export class Brood {
  readonly group = new T.Group();
  readonly air = new Tempest(floorHeight, floorY);
  readonly petals = new Petals();
  readonly fingers = new FingerBones();
  readonly slab = new TurfSlab();
  readonly grooves = new CardPool(grooveInk(), 6, 1, false);
  readonly bile: Melt;
  readonly gore: Melt;
  /** The emperor's fire. */
  readonly pyre: Melt;
  /** The fallen emperor's glass, and what his sword leaves in the air. */
  readonly glass: Obsidian;
  readonly cut = new NightCut();
  /** Awake: what his burning sword throws, his six shadows, and liquid fire. */
  readonly sunFire = new SunFire();
  readonly shades = new Shades(this.sunFire);
  /** The cut in the air. */
  readonly rift = new Rift();
  /** The widow's blood in all it can be. */
  readonly sang: BloodWorks;
  readonly corona: Melt;
  /** The god-body's steel and the sinews he ties with. */
  readonly iron = new IronWorks();
  readonly pit = vec4Dial();
  readonly pitLife = vec4Dial();
  readonly pitBeat = vec4Dial();
  private readonly holes = new CardPool(holeInk(), 10, 1, false);
  private readonly pools: CardPool;
  private readonly corner = uniform(new T.Vector2());
  private readonly gullet: T.Mesh;

  constructor() {
    const { time } = this.air.fire;
    this.bile = new Melt(time, 12, 330, BILE, floorHeight);
    this.gore = new Melt(time, 8, 150, ICHOR, floorHeight);
    this.pyre = new Melt(time, 20, 460, graveMelt, floorHeight);
    this.glass = new Obsidian();
    this.sang = new BloodWorks(time);
    this.corona = new Melt(time, 34, 420, coronaMelt, floorHeight);
    this.pools = new CardPool(poolInk(time), 12, 1, false);
    this.gullet = gulletFloor(this.pit, this.pitLife, this.pitBeat, this.corner, time);
    this.group.add(
      this.air.group,
      this.petals.mesh,
      this.bile.group,
      this.gore.group,
      this.pyre.group,
      this.gullet,
      this.holes.mesh,
      this.pools.mesh,
      this.fingers.group,
      this.slab.trench,
      this.slab.mesh,
      this.grooves.mesh,
      this.glass.group,
      this.sang.group,
      this.corona.group,
      this.iron.group,
      this.shades.group,
      this.rift.group,
      this.sunFire.group,
      this.cut.mesh,
    );
  }
  begin(t: number, dt: number, x: number, z: number): void {
    this.air.begin(t, dt, x, z);
    this.petals.mesh.visible = this.gullet.visible = false;
    this.slab.hide();
    this.shades.hide();
    this.rift.hide();
    this.cut.mesh.visible = false;
    this.sang.hide();
  }
  end(): void {
    this.air.end();
    for (const p of [
      this.bile,
      this.gore,
      this.pyre,
      this.holes,
      this.pools,
      this.fingers,
      this.grooves,
      this.glass,
      this.corona,
      this.sunFire,
      this.sang,
      this.iron,
    ])
      p.end();
  }
  /** The throat under the petals: x, z, radius, turn; shown until the frame ends. */
  throat(x: number, z: number, r: number, yaw: number): void {
    this.pit.value.set(x, z, r, yaw);
    this.corner.value.set(Math.round(x), Math.round(z));
    this.gullet.visible = true;
  }
  /** Dust on the scale of a body fifteen metres long. */
  dust(x: number, y: number, z: number, size: number, seed: number, u: number, tint: Tint): void {
    const lit = 1 - 0.72 * GU.uNight.value;
    this.air.dust(x, y, z, size * 1.75, seed, u, [tint[0] * lit, tint[1] * lit, tint[2] * lit]);
  }
  /** Lumps of the crust thrown from round (x, z), turning over as they fly, `b` seconds after. */
  hurl(x: number, z: number, r: number, b: number, n: number, speed: number, size: number, seed: number): void {
    if (b <= 0 || b > 2.4) return;
    for (let i = 0; i < n; i++) {
      const j = seed + i * 13;
      const turn = ((i + dice(j, 1)) / n) * Math.PI * 2;
      const lift = speed * (0.55 + 0.6 * dice(j, 2));
      const out = r + speed * (0.12 + 0.34 * dice(j, 3)) * b;
      const [px, pz] = [x + Math.sin(turn) * out, z + Math.cos(turn) * out];
      const y = floorY(px, pz) + lift * b - 10 * b * b;
      if (y < floorY(px, pz) - 0.6) continue;
      const spin = b * (2 + 5 * dice(j, 4)) + i;
      const [c, s] = [Math.cos(spin), Math.sin(spin)];
      const long = size * (0.4 + 0.8 * dice(j, 5) ** 2);
      this.air.relics.block.put([px, y, pz], [s * Math.cos(turn), c, s * Math.sin(turn)], i, long, long * 0.8, 0);
    }
  }
  hole(x: number, y: number, z: number, r: number, seed: number, u: number): void {
    if (u > 0 && u < 1) this.holes.lay(x, y + 0.06, z, r * 4, seed, seed, u);
  }
  pool(x: number, y: number, z: number, r: number, seed: number, u: number): void {
    if (u > 0 && u < 1) this.pools.lay(x, y + 0.07, z, r * 2.35, seed, seed, u);
  }
}
