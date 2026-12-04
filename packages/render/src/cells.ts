// Instances split into spatial cells: each cell is frustum-culled on its own (main and shadow passes) and picks a LOD.
import { type BufferGeometry, type Color, Group, InstancedMesh, type Material, type Matrix4 } from 'three/webgpu';

export interface CellPart {
  geo: BufferGeometry;
  mat: Material;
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
}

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
  x: number;
  y: number;
  z: number;
  hx: number;
  hz: number;
  /** Meshes per level. */
  meshes: InstancedMesh[][];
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
      const e = (matrices[i] as Matrix4).elements;
      return `${Math.floor((e[12] as number) / o.size)},${Math.floor((e[14] as number) / o.size)}`;
    };
    const groups = Object.groupBy(matrices.keys(), key);
    for (const ids of Object.values(groups)) if (ids) this.cells.push(this.build(ids, matrices, colors, o));
  }

  /** Number of cells (draw calls per part per visible cell). */
  get count(): number {
    return this.cells.length;
  }

  /** Picks each cell's level from the eye distance; `lod` < 1 pulls every switch distance in. No allocation. */
  update(eye: Eye, lod = 1): void {
    for (const c of this.cells) {
      const dx = Math.max(0, Math.abs(eye.x - c.x) - c.hx);
      const dz = Math.max(0, Math.abs(eye.z - c.z) - c.hz);
      const d = Math.hypot(dx, eye.y - c.y, dz);
      let lv = 0;
      while (lv < this.levels.length - 1 && d >= (this.levels[lv] as CellLevel).until * lod) lv++;
      if (lv === c.shown) continue;
      for (const m of c.meshes[c.shown] as InstancedMesh[]) m.visible = false;
      for (const m of c.meshes[lv] as InstancedMesh[]) m.visible = true;
      c.shown = lv;
    }
  }

  private build(ids: number[], matrices: readonly Matrix4[], colors: readonly Color[] | null, o: CellOpts): Cell {
    const mesh = (p: CellPart): InstancedMesh => {
      const im = new InstancedMesh(p.geo, p.mat, ids.length);
      ids.forEach((id, i) => {
        im.setMatrixAt(i, matrices[id] as Matrix4);
        if (colors) im.setColorAt(i, colors[id] as Color);
      });
      im.receiveShadow = o.receiveShadow ?? false;
      if (o.layer !== undefined) im.layers.set(o.layer);
      im.computeBoundingSphere();
      this.group.add(im);
      return im;
    };
    const meshes = this.levels.map((lv, k) =>
      lv.parts.map((p) => {
        const im = mesh(p);
        im.castShadow = lv.castShadow ?? false;
        im.visible = k === 0;
        return im;
      }),
    );
    const s = meshes[0]?.[0]?.boundingSphere;
    if (!s) throw new Error('InstanceCells: no bounding sphere');
    const xs = ids.map((id) => (matrices[id] as Matrix4).elements[12] as number);
    const zs = ids.map((id) => (matrices[id] as Matrix4).elements[14] as number);
    const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    const rect = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2 };
    return { ...rect, y: s.center.y, meshes, shown: 0 };
  }
}
