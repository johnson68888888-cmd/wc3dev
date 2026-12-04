// Instances split into spatial cells: each cell is frustum-culled on its own (main and shadow passes) and picks a LOD.
import { type BufferGeometry, type Color, Group, InstancedMesh, type Material, type Matrix4 } from 'three/webgpu';

export interface CellPart {
  geo: BufferGeometry;
  mat: Material;
}

export interface CellLevel {
  /** Meshes drawn for each instance at this level (e.g. foliage + trunk). */
  parts: readonly CellPart[];
  /** Used while the eye is nearer than this to the cell's bounding sphere, m. The last level is used beyond. */
  until: number;
  castShadow?: boolean;
}

export interface CellOpts {
  /** Cell edge length on the ground (x / z), m. */
  size: number;
  receiveShadow?: boolean;
}

/** Minimal eye position (a THREE.Vector3 works). */
export interface Eye {
  x: number;
  y: number;
  z: number;
}

interface Cell {
  x: number;
  y: number;
  z: number;
  r: number;
  /** Meshes per level. */
  meshes: InstancedMesh[][];
  shown: number;
}

export class InstanceCells {
  readonly group = new Group();
  private readonly cells: Cell[] = [];

  constructor(
    private readonly levels: readonly CellLevel[],
    matrices: readonly Matrix4[],
    colors: readonly Color[] | null,
    o: CellOpts,
  ) {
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

  /** Picks each cell's level from the eye distance. No allocation. */
  update(eye: Eye): void {
    for (const c of this.cells) {
      const d = Math.max(0, Math.hypot(eye.x - c.x, eye.y - c.y, eye.z - c.z) - c.r);
      let lv = 0;
      while (lv < this.levels.length - 1 && d >= (this.levels[lv] as CellLevel).until) lv++;
      if (lv === c.shown) continue;
      for (const m of c.meshes[c.shown] as InstancedMesh[]) m.visible = false;
      for (const m of c.meshes[lv] as InstancedMesh[]) m.visible = true;
      c.shown = lv;
    }
  }

  private build(ids: number[], matrices: readonly Matrix4[], colors: readonly Color[] | null, o: CellOpts): Cell {
    const meshes = this.levels.map((lv, k) =>
      lv.parts.map((p) => {
        const im = new InstancedMesh(p.geo, p.mat, ids.length);
        ids.forEach((id, i) => {
          im.setMatrixAt(i, matrices[id] as Matrix4);
          if (colors) im.setColorAt(i, colors[id] as Color);
        });
        im.castShadow = lv.castShadow ?? false;
        im.receiveShadow = o.receiveShadow ?? false;
        im.visible = k === 0;
        im.computeBoundingSphere();
        this.group.add(im);
        return im;
      }),
    );
    const s = meshes[0]?.[0]?.boundingSphere;
    if (!s) throw new Error('InstanceCells: no bounding sphere');
    return { x: s.center.x, y: s.center.y, z: s.center.z, r: s.radius, meshes, shown: 0 };
  }
}
