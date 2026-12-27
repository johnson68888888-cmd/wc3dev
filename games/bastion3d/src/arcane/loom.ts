// Everything the court's effects are woven of, in capped pools: fire, light and dust of the shared storm, ice, leaves
// of the codex, glints, rifts, frost and cracks on the ground, the floating gear and the black sun.

import * as T from 'three/webgpu';
import { Obsidian } from '../calamity/obsidian.ts';
import { CardPool } from '../fx/cards.ts';
import type { Tint } from '../fx/fire-stage.ts';
import { Melt } from '../fx/melt.ts';
import { Tempest } from '../sky/storm.ts';
import { groundY } from '../world/heights.ts';
import { flockCoat } from './coat.ts';
import { Eclipse } from './eclipse.ts';
import { arcanePiece } from './files.ts';
import { Flock } from './flock.ts';
import { FrostPoses } from './frost-pose.ts';
import { Grand } from './grand/grand.ts';
import { crackInk, gateInk, glintInk, iceInk, pageInk, rimeInk } from './inks.ts';
import { frostTide } from './umbra-ink.ts';

const WARES = { W02: 4, W05: 14, W10: 10, W11: 4 } as const;
export type Ware = keyof typeof WARES;
function leaf(): T.BufferGeometry {
  const geo = new T.PlaneGeometry(0.72, 1, 6, 1);
  const p = geo.attributes.position;
  for (let k = 0; k < p.count; k++) p.setZ(k, Math.cos(p.getX(k) * 4) * 0.09);
  geo.computeVertexNormals();
  return geo;
}
const way = new T.Vector3();

export class Loom {
  readonly storm = new Tempest(undefined, undefined, [0.45, 0.13, 0.02]);
  readonly ice = new Obsidian(iceInk());
  readonly frost = new FrostPoses(this.ice.chips.remaining);
  readonly pages = new Flock(leaf(), pageInk(), 520);
  readonly wares: Record<Ware, Flock>;
  /** The slab of a called image: only half there, like him. */
  readonly shade: Flock;
  readonly eclipse = new Eclipse(this.storm.fire.time);
  /** Frost that rolls like a sea. */
  readonly tide = new Melt(this.storm.fire.time, 6, 40, frostTide());
  /** The master's own great things. */
  readonly grand = new Grand();
  readonly group = new T.Group();
  private readonly stars = new CardPool(glintInk(), 900, 9, false);
  private readonly mouths = new CardPool(gateInk(this.storm.fire.time), 26, 7, true);
  private readonly rimes = new CardPool(rimeInk(), 70, 2, false);
  private readonly rents = new CardPool(crackInk(this.storm.fire.time), 320, 2, true);

  constructor() {
    const make = (id: Ware): Flock => {
      const { geo, mat } = arcanePiece(id);
      return new Flock(geo, flockCoat(mat), WARES[id]);
    };
    this.wares = { W02: make('W02'), W05: make('W05'), W10: make('W10'), W11: make('W11') };
    const { geo, mat } = arcanePiece('W05');
    this.shade = new Flock(geo.clone(), flockCoat(mat, true), 4, false);
    this.group.add(
      this.shade.mesh,
      this.storm.group,
      this.ice.group,
      this.pages.mesh,
      ...Object.values(this.wares).map((w) => w.mesh),
      this.eclipse.group,
      this.tide.group,
      this.grand.group,
      this.stars.mesh,
      this.mouths.mesh,
      this.rimes.mesh,
      this.rents.mesh,
    );
  }
  get time(): number {
    return this.storm.time;
  }
  glint([x, y, z]: readonly number[], size: number, [r, g, b]: Tint, power: number): void {
    if (power > 0.02) this.stars.tint(r, g, b).face(x, y, z, size, size, 0, power);
  }
  /** A rift standing at (x, y, z), `open` 0..1; `white` the bright one. */
  gate([x, y, z]: readonly number[], w: number, h: number, open: number, white: boolean, seed: number): void {
    if (open > 0.01) this.mouths.tint(white ? 1 : 0, 0, 0).stand(x, y, z, w, h, 0.12, seed, Math.min(1, open));
  }
  /** Frost `r` metres round, `grown` 0..1 and `thawed` 0..1. */
  rime(x: number, z: number, r: number, grown: number, thawed: number, seed: number): void {
    if (grown > 0.02 && thawed < 1)
      this.rimes.tint(grown, 0, 0).lay(x, groundY(x, z) + 0.05, z, r * 2.4, seed, seed, thawed);
  }
  /** A crack from `a` to `b` on the ground, `w` metres across with its light; `heat` 0..1. */
  crack(a: readonly number[], b: readonly number[], w: number, tint: Tint, heat: number, seed: number): void {
    if (heat < 0.02) return;
    const [ya, yb] = [groundY(a[0], a[1]) + 0.06, groundY(b[0], b[1]) + 0.06];
    way.set(b[0] - a[0], yb - ya, b[1] - a[1]);
    const d = way.length();
    if (d > 0.05) this.rents.tint(...tint).along(a[0], ya, a[1], w, d, way.divideScalar(d), seed, heat);
  }
  begin(t: number, dt: number, x: number, z: number): void {
    this.storm.begin(t, dt, x, z);
  }
  end(): void {
    this.storm.end();
    this.ice.end();
    this.pages.end();
    for (const w of Object.values(this.wares)) w.end();
    this.shade.end();
    this.eclipse.end();
    this.tide.end();
    this.grand.end();
    for (const p of [this.stars, this.mouths, this.rimes, this.rents]) p.end();
  }
}
