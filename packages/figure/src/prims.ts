// Figure primitives: tagged tubes, blobs, boxes, beams and rags collected into one part list, with a low-LOD mode.

import {
  beamGeo,
  blobGeo,
  type Deform,
  lumpy,
  type RagOpts,
  type Rgb,
  ragGeo,
  roughBox,
  type TubeOpts,
  tag,
  tagBy,
  tubeGeo,
  type Vec3,
  xf,
} from '@wc3dev/procgeo';
import type * as THREE from 'three/webgpu';
import type { AoOpts } from './ao.ts';
import type { FigureRig } from './build.ts';
import { FIG_COL, JOINT } from './rig.ts';
import type { BlendOpts } from './skin.ts';

const ZERO: Vec3 = [0, 0, 0];
/** Longest bounding-box side (m) a part needs to survive LOD 3. */
const FAR_MIN_SIZE = 0.16;

export type FigureOpts = {
  /** level of detail: 0 full; 1 fewer segments, no `fine` details, no glowing eyes; 2 coarser still (distant crowds);
   *  3 a minimal silhouette (the farthest crowds) */
  lod?: 0 | 1 | 2 | 3;
  /** default lumpiness of tubes */
  lump?: number;
  /** blend vertices across joints (`blendJoints`; the material needs `crowdPosition(…, { blend: true })`) */
  blend?: boolean | BlendOpts;
  /** proportions to map the rest pose to (implies blend; pose with `rig.piv`) */
  rig?: FigureRig;
  /** bake self-occlusion into the vertex colours (`bakeAO`; ~30 ms per 10k vertices, no shader cost) */
  ao?: boolean | AoOpts;
};
/** Segment counts of LOD levels 1 to 3: tube length / radial, painted limb length, blob and ball resolution, rags. */
interface LowSeg {
  tub: number;
  rad: number;
  limb: number;
  blob: readonly [number, number];
  ball: readonly [number, number];
  rag: number;
}
const LOW: readonly LowSeg[] = [
  { tub: 3, rad: 5, limb: 5, blob: [7, 5], ball: [8, 6], rag: 7 },
  { tub: 2, rad: 4, limb: 3, blob: [5, 4], ball: [6, 4], rag: 5 },
  { tub: 1, rad: 3, limb: 2, blob: [4, 3], ball: [4, 3], rag: 3 },
];
/** Tube radius: constant or a profile over t in [0, 1]. */
export type Radius = number | ((t: number) => number);
/** Vertex paint for one-piece limbs: [r, g, b, skin]; may return one reused scratch tuple (tagBy reads it at once). */
export type Paint = (x: number, y: number, z: number) => readonly [number, number, number, number];
export type FigRagOpts = RagOpts & { rot?: Vec3; skin?: number };

/**
 * Raw primitives. They are arrow properties so a body builder may destructure them (`const { B, T } = F`).
 * part = rig part id, col = vertex colour, skin = aSkin flag (0 cloth, 1 skin, 2 glowing eyes).
 */
export class Prims {
  readonly lo: boolean;
  /** LOD 3 drops every part smaller than FAR_MIN_SIZE: only the silhouette is left. */
  private readonly far: boolean;
  /** Segment counts of the low levels (level 0 uses each part's own). */
  private readonly seg: LowSeg;
  readonly lump: number;
  readonly C = FIG_COL;
  readonly J = JOINT;
  readonly parts: THREE.BufferGeometry[] = [];

  constructor(opt: FigureOpts = {}) {
    this.lo = (opt.lod ?? 0) > 0;
    this.far = opt.lod === 3;
    this.seg = LOW[Math.max(0, (opt.lod ?? 0) - 1)];
    this.lump = opt.lump ?? 0.04;
  }

  private add(geo: THREE.BufferGeometry): void {
    if (this.far) {
      geo.computeBoundingBox();
      const b = geo.boundingBox as THREE.Box3;
      if (Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z) < FAR_MIN_SIZE) return;
    }
    this.parts.push(geo);
  }

  /** Tube along pts. */
  T = (pts: readonly Vec3[], r: Radius, part: number, col: Rgb, skin = 0, o: TubeOpts = {}): void => {
    const lo = this.lo;
    const geo = tubeGeo(pts, typeof r === 'function' ? r : () => r, {
      tub: lo ? Math.min(this.seg.tub, o.tub ?? 6) : (o.tub ?? 6),
      rad: lo ? this.seg.rad : (o.rad ?? 8),
      lump: o.lump ?? this.lump,
      freq: o.freq ?? 6,
      sx: o.sx ?? 1,
      sz: o.sz ?? 1,
      cap0: o.cap0 ?? true,
      cap1: o.cap1 ?? true,
      seed: o.seed ?? 0,
    });
    this.add(tag(geo, part, col, skin));
  };

  /** Tube with per-vertex paint (one continuous limb). */
  TC = (pts: readonly Vec3[], r: (t: number) => number, part: number, paint: Paint, o: TubeOpts = {}): void => {
    const lo = this.lo;
    const geo = tubeGeo(pts, r, {
      tub: lo ? this.seg.limb : (o.tub ?? 12),
      rad: lo ? this.seg.rad : (o.rad ?? 9),
      lump: o.lump ?? this.lump,
      freq: 6,
      seed: o.seed ?? 0,
      e: o.e ?? 0.035,
      cap1: o.cap1 ?? true,
    });
    this.add(tagBy(geo, part, paint));
  };

  /** Lumpy ellipsoid with half extents sc at p; glowing eyes (skin 2) are dropped in the low LOD. */
  B = (
    sc: Vec3,
    p: Vec3,
    part: number,
    col: Rgb,
    skin = 0,
    amt = 0.1,
    res: readonly [number, number] = [12, 9],
  ): void => {
    const lo = this.lo;
    if (lo && skin === 2) return;
    const blob = blobGeo(
      lumpy(sc[0], sc[1], sc[2], amt, 4, p[0] * 7 + p[1]),
      lo ? Math.min(res[0], this.seg.blob[0]) : res[0],
      lo ? Math.min(res[1], this.seg.blob[1]) : res[1],
    );
    this.add(tag(xf(blob, p), part, col, skin));
  };

  /** Unit sphere deformed by fn, placed at p. */
  D = (
    fn: Deform,
    p: Vec3,
    part: number,
    col: Rgb,
    skin = 0,
    res: readonly [number, number] = [16, 12],
    r: Vec3 = ZERO,
  ): void => {
    const lo = this.lo;
    this.add(
      tag(xf(blobGeo(fn, lo ? this.seg.ball[0] : res[0], lo ? this.seg.ball[1] : res[1]), p, r), part, col, skin),
    );
  };

  box = (w: number, h: number, d: number, p: Vec3, part: number, col: Rgb, r: Vec3 = ZERO, skin = 0): void => {
    this.add(tag(xf(roughBox(w, h, d, 0.004, this.lo ? 1 : 2), p, r), part, col, skin));
  };

  beam = (a: Vec3, b: Vec3, w: number, h: number, part: number, col: Rgb, skin = 0): void => {
    this.add(tag(beamGeo(a, b, w, h, 0), part, col, skin));
  };

  /** Hanging shell of revolution (skirts, sleeve ends, hoods) from p down by h. */
  rag = (r0: number, r1: number, h: number, p: Vec3, part: number, col: Rgb, o: FigRagOpts = {}, skin = 0): void => {
    const lo = this.lo;
    const g = ragGeo(r0, r1, h, { ...o, seg: lo ? this.seg.rag : (o.seg ?? 14), rows: lo ? 1 : (o.rows ?? 3) });
    this.add(tag(xf(g, p, o.rot ?? ZERO), part, col, o.skin ?? skin));
  };

  /** Any geometry, transformed and tagged. */
  put = (geo: THREE.BufferGeometry, p: Vec3, part: number, col: Rgb, r: Vec3 = ZERO, skin = 0): void => {
    this.add(tag(xf(geo, p, r), part, col, skin));
  };

  /** Details skipped in the low LOD. */
  fine = (fn: () => void): void => {
    if (!this.lo) fn();
  };
}
