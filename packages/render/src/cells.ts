// Instances split into spatial cells: each cell is frustum-culled on its own (main and shadow passes) and picks a LOD.
import {
  Box3,
  type BufferGeometry,
  type Color,
  type Frustum,
  Group,
  type InstancedBufferAttribute,
  type InstancedMesh,
  type Material,
  type Matrix4,
  Sphere,
} from 'three/webgpu';
import {
  bareInstances,
  type Cell,
  type CellRect,
  cellGeometry,
  cellRect,
  fill,
  groupCells,
  instanceAttributes,
  instancesBox,
  partsBox,
  type Square,
  showSquare,
  spread,
  variantIds,
} from './cell-instances.ts';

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
  /** Levels are picked for whole squares of this edge, m (default `size`): a finer `size` then culls more without
   *  changing which instances switch level together. */
  levelSize?: number;
  /** Edge of the squares drawn as one mesh per part while every cell of theirs in view is at the last level, m: the
   *  same instances in far fewer draw calls. Omitted: cells are always drawn on their own. */
  farSize?: number;
  receiveShadow?: boolean;
  /** Put every mesh on this layer only. SHADOW_LAYER + a castShadow level = coarse shadow-only casters (on their
   *  own, usually larger grid), so the shadow pass never draws the detailed level. */
  layer?: number;
  /** Variant of each instance, for parts drawn for one variant only (e.g. detailed variants, one shared far part). */
  variants?: readonly number[];
  /** Extra per-instance vertex attributes for custom materials: `data` holds `size` numbers per instance id. */
  attributes?: Readonly<Record<string, { size: number; data: ArrayLike<number> }>>;
}

/** Layer seen only by shadow cameras that enable it (main cameras see layer 0). */
export const SHADOW_LAYER = 1;

/** No culling: every cell is drawn. */
const ANYWHERE: readonly Frustum[] = [];
const inAll = (frusta: readonly Frustum[], box: Box3): boolean => {
  for (const f of frusta) if (!f.intersectsBox(box)) return false;
  return true;
};

/** Minimal eye position (a THREE.Vector3 works). */
export interface Eye {
  x: number;
  y: number;
  z: number;
}

export class InstanceCells {
  readonly group = new Group();
  readonly instanceCount: number;
  private readonly cells: Cell[] = [];
  private readonly squares: Square[] = [];

  private readonly levels: readonly CellLevel[];
  private thin = 1;
  private lastLimit = -1;
  /** Inputs of the last update(): eye, lod, number of frusta, then 6 planes x (normal, constant) of each (max. 2). */
  private readonly lastKey = new Float64Array(5 + 48);
  private readonly key = new Float64Array(5 + 48);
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
    this.instanceCount = matrices.length;
    const part = partsBox(levels);
    const all = Array.from(matrices.keys());
    const cell = (ids: readonly number[], square: readonly number[] = ids): Cell => {
      const box = instancesBox(part, ids, matrices);
      const rect = cellRect(square, matrices, square === ids ? box : instancesBox(part, square, matrices));
      return { box, rect, meshes: this.build(ids, box, matrices, colors, o, 0), shown: 0, want: 0 };
    };
    const split = (square: number[]): number[][] => (o.levelSize ? groupCells(square, matrices, o.size) : [square]);
    for (const wide of o.farSize ? groupCells(all, matrices, o.farSize) : [all]) {
      const groups: number[][] = [];
      const cells: Cell[] = [];
      for (const square of groupCells(wide, matrices, o.levelSize ?? o.size))
        for (const ids of split(square)) {
          groups.push(ids);
          cells.push(cell(ids, square));
        }
      const box = cells.reduce((sum, c) => sum.union(c.box), new Box3());
      const far = o.farSize && cells.length > 1 ? this.farMeshes(groups, box, matrices, colors, o) : null;
      this.squares.push({ box, cells, far, farShown: false });
      this.cells.push(...cells);
    }
  }

  /** One mesh per part of the last level for all `groups`, hidden. */
  private farMeshes(
    groups: readonly (readonly number[])[],
    box: Box3,
    matrices: readonly Matrix4[],
    colors: readonly Color[] | null,
    o: CellOpts,
  ): InstancedMesh[] {
    const meshes = this.build(spread(groups), box, matrices, colors, o, this.levels.length - 1).flat();
    for (const m of meshes) m.visible = false;
    return meshes;
  }

  /** Number of cells (draw calls per part per visible cell). */
  get count(): number {
    return this.cells.length;
  }

  /**
   * Caps the distance choice at maxLevel (e.g. keep the original model instead of a billboard).
   * Picks each cell's level from the eye distance; `lod` < 1 pulls every switch distance in. Cells whose
   * box lies outside one of `frusta` (at most 2) are hidden: pass the main camera's for cells that cast no shadow, the
   * light's shadow camera and the view's `casterFrustum` for SHADOW_LAYER casters. Returns at once when eye, lod and
   * frusta are exactly those of the last call. No allocation.
   */
  update(eye: Eye, lod = 1, frusta = ANYWHERE, maxLevel = this.levels.length - 1): void {
    if (this.unchanged(eye, lod, frusta) && maxLevel === this.lastLimit) return;
    this.lastLimit = maxLevel;
    for (const q of this.squares) {
      const inView = q.far === null || inAll(frusta, q.box);
      for (const c of q.cells)
        c.want = inView && inAll(frusta, c.box) ? Math.min(maxLevel, this.level(c.rect, eye, lod)) : -1;
      showSquare(q, this.levels.length - 1);
    }
  }

  private unchanged(eye: Eye, lod: number, frusta: readonly Frustum[]): boolean {
    const k = this.key;
    k[0] = eye.x;
    k[1] = eye.y;
    k[2] = eye.z;
    k[3] = lod;
    k[4] = frusta.length;
    let n = 5;
    for (const f of frusta)
      for (const p of f.planes) {
        k[n++] = p.normal.x;
        k[n++] = p.normal.y;
        k[n++] = p.normal.z;
        k[n++] = p.constant;
      }
    const last = this.lastKey;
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
    for (const q of this.squares) if (q.far) this.apply(q.far, this.levels.length - 1);
  }

  /** Takes the cells out of the scene and frees their instance buffers and per-cell geometries; the parts' shared
   *  geometry and materials stay. */
  dispose(): void {
    this.group.removeFromParent();
    for (const m of this.group.children as InstancedMesh[]) m.dispose();
    this.group.clear();
    this.cells.length = 0;
    this.squares.length = 0;
    for (const a of this.extra) a.dispose();
    this.extra.length = 0;
    for (const g of this.geos) g.dispose();
    this.geos.length = 0;
  }

  private level(c: CellRect, eye: Eye, lod: number): number {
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

  /** The cell's meshes per level (none below level `from`), level 0 shown. */
  private build(
    ids: readonly number[],
    box: Box3,
    matrices: readonly Matrix4[],
    colors: readonly Color[] | null,
    o: CellOpts,
    from: number,
  ): InstancedMesh[][] {
    const sphere = box.getBoundingSphere(new Sphere());
    const extra = o.attributes ? this.attributesOf(ids, o.attributes) : null;
    const attrsFor = (own: readonly number[]) =>
      own.length !== ids.length && o.attributes ? this.attributesOf(own, o.attributes) : extra;
    let shared: InstancedMesh | null = null;
    const mesh = (p: CellPart, lv: CellLevel, shown: boolean): InstancedMesh[] => {
      const own = p.variant === undefined ? ids : variantIds(ids, o.variants, p.variant);
      if (own.length === 0) return [];
      const whole = own.length === ids.length;
      // A filtered draw uses a compacted matrix buffer. Its vertex attributes must follow the same ids.
      const attrs = attrsFor(own);
      const im = bareInstances(attrs ? this.track(cellGeometry(p.geo, attrs)) : p.geo, p.mat, own.length);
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
    const meshes = this.levels.map((lv, k) => (k < from ? [] : lv.parts.flatMap((p) => mesh(p, lv, k === 0))));
    for (let k = 0; k < meshes.length; k++) this.apply(meshes[k], k);
    return meshes;
  }

  private track(g: BufferGeometry): BufferGeometry {
    this.geos.push(g);
    return g;
  }

  private attributesOf(
    ids: readonly number[],
    attrs: NonNullable<CellOpts['attributes']>,
  ): Record<string, InstancedBufferAttribute> {
    const out = instanceAttributes(ids, attrs);
    this.extra.push(...Object.values(out));
    return out;
  }
}
