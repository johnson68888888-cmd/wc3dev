// All light, fire, smoke and wreckage of the sky forge in a few capped pools: fire and dust from the shared stage, and
// its own beams, jets, pressure rings and charged ground.
import { uniform } from 'three/tsl';
import * as T from 'three/webgpu';
import { blaze } from '../caldera/caldera-ink.ts';
import { CardPool } from '../fx/cards.ts';
import { FireStage, type Tint } from '../fx/fire-stage.ts';
import { fieldAt, fieldMap, groundSheet } from '../fx/ground-sheet.ts';
import { Melt } from '../fx/melt.ts';
import { camera } from '../render/render.ts';
import { cornerHeight, type Relief } from '../world/corner-tex.ts';
import { groundY } from '../world/heights.ts';
import { Cosmos } from './cosmos.ts';
import { Relics } from './relics.ts';
import { nightMelt, starMelt } from './scar-ink.ts';
import { beamInk, groundInk, jetInk, ringInk } from './volt-ink.ts';

/** Metres of ground that remember; under the 41 m of the heat field, past which its marks come round again. */
const SPAN = 38;
const DUST: Tint = [0.2, 0.17, 0.13];

export class Tempest {
  readonly fire = new FireStage({
    rock: 220,
    crust: 260,
    seams: { shade: 0.9, tinted: false, glow: blaze },
    fade: [0.5, 5, 0.75],
  });
  readonly group = new T.Group();
  /** Molten ground on the move: walls of it and gobs. */
  readonly melt: Melt;
  /** The same torn out of the ground by his claws, blue. */
  readonly surge: Melt;
  readonly cosmos: Cosmos;
  readonly relics = new Relics();
  private readonly beams: CardPool;
  private readonly jets: CardPool;
  private readonly rings: CardPool;
  private readonly corner = uniform(new T.Vector2());
  private readonly map: T.DataTexture;
  private readonly sheet: T.Mesh;
  private readonly way = new T.Vector3();
  time = 0;

  /** The ground may be that of other metres than the world's, for shaders and for what is placed here; `live`: colour
   *  of what still runs in ground that was struck. */
  constructor(relief: Relief = cornerHeight, ground = groundY, live?: Tint) {
    const { fire } = this;
    fire.heightAt = ground;
    this.melt = new Melt(fire.time, 12, 160, starMelt, relief);
    this.surge = new Melt(fire.time, 24, 60, nightMelt, relief);
    this.beams = new CardPool(beamInk(fire.time), 64, 7, true);
    this.jets = new CardPool(jetInk(fire.time), 220, 6, true);
    this.rings = new CardPool(ringInk(), 40, 3, false);
    this.map = fieldMap(fire.field);
    const ink = (p: T.Node<'vec2'>) => groundInk(p, (q) => fieldAt(this.map, q), fire.time, live);
    this.sheet = groundSheet(SPAN, this.corner, ink, relief);
    this.cosmos = new Cosmos(fire.time);
    this.group.add(
      this.cosmos.group,
      this.relics.group,
      fire.group,
      this.melt.group,
      this.surge.group,
      this.sheet,
      this.beams.mesh,
      this.jets.mesh,
      this.rings.mesh,
    );
  }
  /** Pieces of the next frame, round (x, z): the ground is remembered only there. */
  begin(t: number, dt: number, x: number, z: number): void {
    const { fire } = this;
    this.time = t;
    fire.begin(this.way.set(x, 0, z), 0, t);
    fire.field.centre(x, z);
    fire.field.cool(dt);
    this.corner.value.set(Math.round(x), Math.round(z));
    this.map.needsUpdate = true;
  }
  end(): void {
    this.fire.end();
    this.cosmos.end();
    this.melt.end();
    this.surge.end();
    this.relics.end();
    this.sheet.visible = this.fire.field.alive;
    this.beams.end();
    this.jets.end();
    this.rings.end();
  }
  /** A shaft from `a` to `b`, `w` metres across with its glow; `u` 0..1 its age. */
  beam(a: readonly number[], b: readonly number[], w: number, tint: Tint, seed: number, u: number): void {
    if (u < 0 || u >= 1) return;
    const { way } = this;
    way.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const d = way.length();
    if (d < 0.05) return;
    this.beams.tint(...tint).along(a[0], a[1], a[2], w, d, way.divideScalar(d), seed, u);
  }
  /** Fire streaming from (x, y, z) along the unit vector (dx, dy, dz), `long` metres and `w` wide. */
  jet(
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
    long: number,
    w: number,
    tint: Tint,
    seed: number,
    u = 0,
  ): void {
    if (u < 0 || u >= 1 || long < 0.05) return;
    this.jets.tint(...tint).along(x, y, z, w, long, this.way.set(dx, dy, dz), seed, u);
  }
  /** A pressure front `r` metres out on the ground. */
  ring(x: number, y: number, z: number, r: number, tint: Tint, seed: number, u: number): void {
    if (u < 0 || u >= 1) return;
    this.rings.tint(...tint).lay(x, y + 0.07, z, r * 2.3, seed, seed, u);
  }
  glow(x: number, y: number, z: number, size: number, tint: Tint, power: number): void {
    // drawn towards the eye and smaller by as much, so the ground does not cut a line through a great one
    const { way } = this;
    way.set(camera.position.x - x, camera.position.y - y, camera.position.z - z);
    const off = size * (0.42 + 0.9 * Math.min(1, Math.max(0, (size - 3) / 4)));
    const u = Math.min(0.62, off / way.length());
    way.multiplyScalar(u);
    this.fire.light(x + way.x, y + way.y, z + way.z, size * (1 - u), tint, power);
  }
  dust(x: number, y: number, z: number, size: number, seed: number, u: number, tint: Tint = DUST): void {
    this.fire.dust(x, y, z, size, seed, u, tint);
  }
}
