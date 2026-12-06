// Kit: collects procedural building / prop parts per material and merges them into one geometry per material.
import { beamGeo, merge, prismGeo, roughBox, type Vec3, xf } from '@wc3dev/procgeo';
import * as THREE from 'three/webgpu';
import { type ChimneyOpts, chimney, type DoorOpts, door, type WindowOpts, window } from './openings.ts';
import * as props from './props.ts';
import * as st from './structure.ts';
import type { MatRef, Palette } from './types.ts';

const ZERO: Vec3 = [0, 0, 0];

/** One merged geometry per material, ready to share between meshes. */
export type KitPart = { mat: THREE.Material; geo: THREE.BufferGeometry };

/** Building / prop builder. Coordinates: y up, centred on x = z = 0, front faces +z; `ry` turns a part. */
export class Kit {
  readonly pal: Palette;
  readonly #parts = new Map<THREE.Material, THREE.BufferGeometry[]>();

  constructor(pal: Palette = {}) {
    this.pal = pal;
  }

  /** key when the palette has it, else fallback. */
  or(key: string, fallback: MatRef): MatRef {
    return key in this.pal ? key : fallback;
  }

  mat(m: MatRef): THREE.Material {
    const r = typeof m === 'string' ? this.pal[m] : m;
    if (!r) throw new Error(`Kit: no material ${String(m)}`);
    return r;
  }

  put(m: MatRef, geo: THREE.BufferGeometry): this {
    const mat = this.mat(m);
    let list = this.#parts.get(mat);
    if (!list) {
      list = [];
      this.#parts.set(mat, list);
    }
    list.push(geo);
    return this;
  }

  // ---- primitives
  box(m: MatRef, w: number, h: number, d: number, p: Vec3, r: Vec3 = ZERO, amt = 0.02): this {
    return this.put(m, xf(roughBox(w, h, d, amt, 2, p[0] * 3 + p[2]), p, r));
  }
  cyl(m: MatRef, r0: number, r1: number, h: number, p: Vec3, r: Vec3 = ZERO, seg = 8): this {
    return this.put(m, xf(new THREE.CylinderGeometry(r0, r1, h, seg), p, r));
  }
  cone(m: MatRef, rr: number, h: number, p: Vec3, seg = 10, r: Vec3 = ZERO): this {
    return this.put(m, xf(new THREE.ConeGeometry(rr, h, seg), p, r));
  }
  roof(m: MatRef, w: number, h: number, d: number, p: Vec3, r: Vec3 = ZERO, over = 0.3): this {
    return this.put(m, xf(prismGeo(w, h, d, over), p, r));
  }
  beam(m: MatRef, a: Vec3, b: Vec3, w = 0.12, h = w, amt = 0.01): this {
    return this.put(m, beamGeo(a, b, w, h, amt));
  }
  geo(m: MatRef, g: THREE.BufferGeometry, p: Vec3 = ZERO, r: Vec3 = ZERO, s = 1): this {
    return this.put(m, xf(g, p, r, s));
  }

  // ---- structure, openings, props (see structure.ts, openings.ts, props.ts)
  foundation(o: st.FoundationOpts): this {
    return this.#with(st.foundation, o);
  }
  walls(o: st.WallsOpts): this {
    return this.#with(st.walls, o);
  }
  gable(o: st.GableOpts): this {
    return this.#with(st.gable, o);
  }
  hip(o: st.HipOpts): this {
    return this.#with(st.hip, o);
  }
  crenels(o: st.CrenelsOpts): this {
    return this.#with(st.crenels, o);
  }
  ladder(o: st.LadderOpts): this {
    return this.#with(st.ladder, o);
  }
  window(o: WindowOpts): this {
    return this.#with(window, o);
  }
  door(o: DoorOpts): this {
    return this.#with(door, o);
  }
  chimney(o: ChimneyOpts): this {
    return this.#with(chimney, o);
  }
  barrel(o: props.BarrelOpts): this {
    return this.#with(props.barrel, o);
  }
  crate(o: props.CrateOpts): this {
    return this.#with(props.crate, o);
  }
  sack(o: props.SackOpts): this {
    return this.#with(props.sack, o);
  }
  logs(o: props.LogsOpts): this {
    return this.#with(props.logs, o);
  }
  lantern(o: props.LanternOpts): this {
    return this.#with(props.lantern, o);
  }
  banner(o: props.BannerOpts): this {
    return this.#with(props.banner, o);
  }
  wheel(o: props.WheelOpts): this {
    return this.#with(props.wheel, o);
  }
  stake(o: props.StakeOpts): this {
    return this.#with(props.stake, o);
  }

  // ---- output
  /** A group with one mesh per material. */
  build(shadow = true): THREE.Group {
    const g = new THREE.Group();
    for (const { mat, geo } of this.merged()) {
      const me = new THREE.Mesh(geo, mat);
      me.castShadow = shadow;
      me.receiveShadow = true;
      g.add(me);
    }
    return g;
  }

  /** One merged geometry per material (cache it and share it between meshes / instances). */
  merged(): KitPart[] {
    return [...this.#parts].map(([mat, geos]) => ({ mat, geo: merge(geos) }));
  }

  #with<O>(part: (k: Kit, o: O) => void, o: O): this {
    part(this, o);
    return this;
  }
}
