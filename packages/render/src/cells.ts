// Instances split into spatial cells: each cell is frustum-culled on its own (main and shadow passes) and picks a LOD.
import {
  Box3,
  BufferGeometry,
  type Color,
  type Frustum,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  type Material,
  type Matrix4,
  Sphere,
  Vector3,
} from 'three/webgpu';

export interface CellPart {
  geo: BufferGeometry;
  mat: Material;
  /** Draw only the instances of this variant (`CellOpts.variants`); omitted: every instance. */
  variant?: number;
}

export interface CellLevel {
  /** Meshes drawn for each instance at this level (e.g. foliage + trunk). */
  parts: readonly CellPart[];
  /** Used while the eye is nearer than this to the cell's instance rectangle, m. The last level is used beyond. */
  until: number;
  castShadow?: boolean;
  /** Fraction of each cell's instances drawn, from the first one (list instances in random order: any prefix is an
   *  even thinning). Default 1. */
  share?: number;
}

export interface CellOpts {
  /** Cell edge length on the ground (x / z), m. */
  size: number;
  receiveShadow?: boolean;
  /** Put every mesh on this layer only. SHADOW_LAYER + a castShadow level = coarse shadow-only casters (on their
   *  own, usually larger grid), so the shadow pass never draws the detailed level. */
  layer?: number;
  /** Variant of each instance, for parts drawn for one variant only (e.g. detailed variants, one shared far part). */
  variants?: readonly number[];
  /** Extra per-instance vertex attributes for custom materials: `data` holds `size` numbers per instance id. */
  attributes?: Readonly<Record<string, { size: number; data: ArrayLike<number> }>>;
}

/** Meshes of the hidden state (shown = -1); shared so update() allocates nothing. */
const NONE: readonly InstancedMesh[] = [];

/** Numeric cell key = cx * stride + cz (|cell index| < 2^25); the Map keeps first-occurrence order. */
const CELL_STRIDE = 2 ** 26;

/** Layer seen only by shadow cameras that enable it (main cameras see layer 0). */
export const SHADOW_LAYER = 1;

/** Minimal eye position (a THREE.Vector3 works). */
export interface Eye {
  x: number;
  y: number;
  z: number;
}

/** Ground rectangle of the instance positions (centre + half extents) and the bounding-sphere centre height. */
interface Cell {
  /** World bounds of every part of every instance (tighter than three's per-mesh bounding sphere). */
  box: Box3;
  x: number;
  y: number;
  z: number;
  hx: number;
  hz: number;
  /** Meshes per level. */
  meshes: InstancedMesh[][];
  /** Shown level, -1 = hidden (outside the frustum). */
  shown: number;
}

export class InstanceCells {
  readonly group = new Group();
  private readonly cells: Cell[] = [];

  private readonly levels: readonly CellLevel[];
  private thin = 1;
  /** Inputs of the last update(): eye, lod, frustum flag, then 6 planes x (normal, constant). */
  private readonly lastKey = new Float64Array(5 + 24);
  private readonly key = new Float64Array(5 + 24);
  private keyed = false;
  private readonly extra: InstancedBufferAttribute[] = [];
  /** Per-cell geometries that add the extra attributes to a part's shared one (freed by dispose). */
  private readonly geos: BufferGeometry[] = [];

  constructor(
    levels: readonly CellLevel[],
    matrices: readonly Matrix4[],
    colors: readonly Color[] | null,
    o: CellOpts,
  ) {
    this.levels = levels;
    const groups = new Map<number, number[]>();
    for (let i = 0; i < matrices.length; i++) {
      const e = matrices[i].elements;
      const key = Math.floor(e[12] / o.size) * CELL_STRIDE + Math.floor(e[14] / o.size);
      const ids = groups.get(key);
      if (ids) ids.push(i);
      else groups.set(key, [i]);
    }
    for (const ids of groups.values()) this.cells.push(this.build(ids, matrices, colors, o));
  }

  /** Number of cells (draw calls per part per visible cell). */
  get count(): number {
    return this.cells.length;
  }

  /**
   * Picks each cell's level from the eye distance; `lod` < 1 pulls every switch distance in. With `frustum`, cells
   * whose box lies outside it are hidden: pass the camera of the only pass that draws these meshes (the main camera
   * for cells that cast no shadow, the light's shadow camera for SHADOW_LAYER casters). Returns at once when eye,
   * lod and frustum are exactly those of the last call. No allocation.
   */
  update(eye: Eye, lod = 1, frustum?: Frustum): void {
    if (this.unchanged(eye, lod, frustum)) return;
    for (const c of this.cells) {
      let lv = -1;
      if (!frustum || frustum.intersectsBox(c.box)) lv = this.level(c, eye, lod);
      if (lv === c.shown) continue;
      for (const m of c.meshes[c.shown] ?? NONE) m.visible = false;
      for (const m of c.meshes[lv] ?? NONE) m.visible = true;
      c.shown = lv;
    }
  }

  private unchanged(eye: Eye, lod: number, frustum?: Frustum): boolean {
    const k = this.key;
    k[0] = eye.x;
    k[1] = eye.y;
    k[2] = eye.z;
    k[3] = lod;
    k[4] = frustum ? 1 : 0;
    if (frustum) {
      for (let i = 0; i < 6; i++) {
        const p = frustum.planes[i];
        k[5 + i * 4] = p.normal.x;
        k[6 + i * 4] = p.normal.y;
        k[7 + i * 4] = p.normal.z;
        k[8 + i * 4] = p.constant;
      }
    }
    const last = this.lastKey;
    const n = frustum ? k.length : 5;
    let same = this.keyed;
    for (let i = 0; same && i < n; i++) same = k[i] === last[i];
    if (same) return true;
    last.set(k);
    this.keyed = true;
    return false;
  }

  private apply(ms: readonly InstancedMesh[], k: number): void {
    const f = (this.levels[k].share ?? 1) * this.thin;
    for (const m of ms) m.count = Math.round(m.instanceMatrix.count * f);
  }

  /** Scales every level's share (0..1, e.g. a quality setting). */
  setThin(t: number): void {
    this.thin = t;
    for (const c of this.cells) for (let k = 0; k < c.meshes.length; k++) this.apply(c.meshes[k], k);
  }

  /** Takes the cells out of the scene and frees their instance buffers and per-cell geometries; the parts' shared
   *  geometry and materials stay. */
  dispose(): void {
    this.group.removeFromParent();
    for (const m of this.group.children as InstancedMesh[]) m.dispose();
    this.group.clear();
    this.cells.length = 0;
    for (const a of this.extra) a.dispose();
    this.extra.length = 0;
    for (const g of this.geos) g.dispose();
    this.geos.length = 0;
  }

  private level(c: Cell, eye: Eye, lod: number): number {
    const dx = Math.max(0, Math.abs(eye.x - c.x) - c.hx);
    const dz = Math.max(0, Math.abs(eye.z - c.z) - c.hz);
    const dy = eye.y - c.y;
    const d2 = dx * dx + dy * dy + dz * dz;
    let lv = 0;
    while (lv < this.levels.length - 1) {
      const r = this.levels[lv].until * lod;
      if (d2 < r * r) break;
      lv++;
    }
    return lv;
  }

  private build(ids: number[], matrices: readonly Matrix4[], colors: readonly Color[] | null, o: CellOpts): Cell {
    const box = this.bounds(ids, matrices);
    const sphere = box.getBoundingSphere(new Sphere());
    const extra = o.attributes ? this.attributesOf(ids, o.attributes) : null;
    let shared: InstancedMesh | null = null;
    const mesh = (p: CellPart, lv: CellLevel, shown: boolean): InstancedMesh[] => {
      const own = p.variant === undefined ? ids : variantIds(ids, o.variants, p.variant);
      if (own.length === 0) return [];
      const im = new InstancedMesh(extra ? this.track(withAttributes(p.geo, extra)) : p.geo, p.mat, own.length);
      const whole = own.length === ids.length;
      if (shared && whole) {
        // every level of a cell draws the same instances: one matrix / colour buffer
        im.instanceMatrix = shared.instanceMatrix;
        im.instanceColor = shared.instanceColor;
      } else fill(im, own, matrices, colors);
      if (whole) shared ??= im;
      im.receiveShadow = o.receiveShadow ?? false;
      im.castShadow = lv.castShadow ?? false;
      im.visible = shown;
      if (o.layer !== undefined) im.layers.set(o.layer);
      // the cell's box encloses every part: no pass over the instances (computeBoundingSphere)
      Object.assign(im, { boundingSphere: sphere, userData: { ids: own } });
      this.group.add(im);
      return [im];
    };
    const meshes = this.levels.map((lv, k) => lv.parts.flatMap((p) => mesh(p, lv, k === 0)));
    for (let k = 0; k < meshes.length; k++) this.apply(meshes[k], k);
    let x0 = Number.POSITIVE_INFINITY;
    let x1 = Number.NEGATIVE_INFINITY;
    let z0 = Number.POSITIVE_INFINITY;
    let z1 = Number.NEGATIVE_INFINITY;
    for (let i = 0; i < ids.length; i++) {
      const e = matrices[ids[i]].elements;
      x0 = Math.min(x0, e[12]);
      x1 = Math.max(x1, e[12]);
      z0 = Math.min(z0, e[14]);
      z1 = Math.max(z1, e[14]);
    }
    const rect = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2 };
    return { ...rect, y: (box.min.y + box.max.y) / 2, box, meshes, shown: 0 };
  }

  private track(g: BufferGeometry): BufferGeometry {
    this.geos.push(g);
    return g;
  }

  private attributesOf(
    ids: readonly number[],
    attrs: NonNullable<CellOpts['attributes']>,
  ): Record<string, InstancedBufferAttribute> {
    const out: Record<string, InstancedBufferAttribute> = {};
    for (const [name, { size, data }] of Object.entries(attrs)) {
      const a = new InstancedBufferAttribute(new Float32Array(ids.length * size), size);
      const dst = a.array;
      for (let i = 0; i < ids.length; i++) {
        const src = ids[i] * size;
        for (let k = 0; k < size; k++) dst[i * size + k] = data[src + k];
      }
      out[name] = a;
      this.extra.push(a);
    }
    return out;
  }

  private bounds(ids: number[], matrices: readonly Matrix4[]): Box3 {
    const part = new Box3();
    for (const lv of this.levels)
      for (const p of lv.parts) {
        if (!p.geo.boundingBox) p.geo.computeBoundingBox();
        part.union(p.geo.boundingBox as Box3);
      }
    return instancesBox(part, ids, matrices);
  }
}

function fill(
  im: InstancedMesh,
  own: readonly number[],
  matrices: readonly Matrix4[],
  colors: readonly Color[] | null,
): void {
  for (let i = 0; i < own.length; i++) {
    im.setMatrixAt(i, matrices[own[i]]);
    if (colors) im.setColorAt(i, colors[own[i]]);
  }
}

function variantIds(ids: readonly number[], variants: readonly number[] | undefined, variant: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < ids.length; i++) if (variants?.[ids[i]] === variant) out.push(ids[i]);
  return out;
}

/** `geo`'s attributes and index plus the per-instance `extra` attributes, as a geometry of its own. */
function withAttributes(geo: BufferGeometry, extra: Record<string, InstancedBufferAttribute>): BufferGeometry {
  const g = new BufferGeometry();
  for (const [name, a] of Object.entries(geo.attributes)) g.setAttribute(name, a);
  for (const [name, a] of Object.entries(extra)) g.setAttribute(name, a);
  g.setIndex(geo.index);
  return g;
}

/** World box of `part` placed by each of `matrices[ids]`: Box3.applyMatrix4 per instance without its 8 corners. */
export function instancesBox(part: Box3, ids: readonly number[], matrices: readonly Matrix4[]): Box3 {
  const c = part.getCenter(new Vector3());
  const h = part.getSize(new Vector3()).multiplyScalar(0.5);
  const lo = [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY];
  const hi = [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY];
  for (const id of ids) {
    const e = matrices[id].elements;
    // centre moves with the matrix; the half extents through its absolute 3 x 3 part (exact for an affine matrix)
    for (let r = 0; r < 3; r++) {
      const m = e[r] * c.x + e[4 + r] * c.y + e[8 + r] * c.z + e[12 + r];
      const x = Math.abs(e[r]) * h.x + Math.abs(e[4 + r]) * h.y + Math.abs(e[8 + r]) * h.z;
      lo[r] = Math.min(lo[r], m - x);
      hi[r] = Math.max(hi[r], m + x);
    }
  }
  return new Box3(new Vector3().fromArray(lo), new Vector3().fromArray(hi));
}
