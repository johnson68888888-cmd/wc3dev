// Instances split into spatial cells: each cell is frustum-culled on its own (main and shadow passes) and picks a LOD.
import {
  Box3,
  type BufferGeometry,
  type Color,
  type Frustum,
  Group,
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
}

/** Meshes of the hidden state (shown = -1); shared so update() allocates nothing. */
const NONE: readonly InstancedMesh[] = [];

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

  constructor(
    levels: readonly CellLevel[],
    matrices: readonly Matrix4[],
    colors: readonly Color[] | null,
    o: CellOpts,
  ) {
    this.levels = levels;
    const key = (i: number): string => {
      const e = matrices[i].elements;
      return `${Math.floor(e[12] / o.size)},${Math.floor(e[14] / o.size)}`;
    };
    const groups = Object.groupBy(matrices.keys(), key);
    for (const ids of Object.values(groups)) if (ids) this.cells.push(this.build(ids, matrices, colors, o));
  }

  /** Number of cells (draw calls per part per visible cell). */
  get count(): number {
    return this.cells.length;
  }

  /**
   * Picks each cell's level from the eye distance; `lod` < 1 pulls every switch distance in. With `frustum`, cells
   * whose box lies outside it are hidden: pass the camera of the only pass that draws these meshes (the main camera
   * for cells that cast no shadow, the light's shadow camera for SHADOW_LAYER casters). No allocation.
   */
  update(eye: Eye, lod = 1, frustum?: Frustum): void {
    for (const c of this.cells) {
      let lv = -1;
      if (!frustum || frustum.intersectsBox(c.box)) lv = this.level(c, eye, lod);
      if (lv === c.shown) continue;
      for (const m of c.meshes[c.shown] ?? NONE) m.visible = false;
      for (const m of c.meshes[lv] ?? NONE) m.visible = true;
      c.shown = lv;
    }
  }

  /** Takes the cells out of the scene and frees their instance buffers; shared geometry and materials stay. */
  dispose(): void {
    this.group.removeFromParent();
    for (const m of this.group.children as InstancedMesh[]) m.dispose();
    this.group.clear();
    this.cells.length = 0;
  }

  private level(c: Cell, eye: Eye, lod: number): number {
    const dx = Math.max(0, Math.abs(eye.x - c.x) - c.hx);
    const dz = Math.max(0, Math.abs(eye.z - c.z) - c.hz);
    const dy = eye.y - c.y;
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    let lv = 0;
    while (lv < this.levels.length - 1 && d >= this.levels[lv].until * lod) lv++;
    return lv;
  }

  private build(ids: number[], matrices: readonly Matrix4[], colors: readonly Color[] | null, o: CellOpts): Cell {
    const box = this.bounds(ids, matrices);
    const sphere = box.getBoundingSphere(new Sphere());
    const mesh = (p: CellPart, lv: CellLevel, shown: boolean): InstancedMesh[] => {
      const own = p.variant === undefined ? ids : ids.filter((id) => o.variants?.[id] === p.variant);
      if (own.length === 0) return [];
      const im = new InstancedMesh(p.geo, p.mat, own.length);
      own.forEach((id, i) => {
        im.setMatrixAt(i, matrices[id]);
        if (colors) im.setColorAt(i, colors[id]);
      });
      im.receiveShadow = o.receiveShadow ?? false;
      im.castShadow = lv.castShadow ?? false;
      im.visible = shown;
      if (o.layer !== undefined) im.layers.set(o.layer);
      // the cell's box encloses every part: no pass over the instances (computeBoundingSphere)
      im.boundingSphere = sphere;
      this.group.add(im);
      return [im];
    };
    const meshes = this.levels.map((lv, k) => lv.parts.flatMap((p) => mesh(p, lv, k === 0)));
    const xs = ids.map((id) => matrices[id].elements[12]);
    const zs = ids.map((id) => matrices[id].elements[14]);
    const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    const rect = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2 };
    return { ...rect, y: (box.min.y + box.max.y) / 2, box, meshes, shown: 0 };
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
