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
import type * as THREE from 'three';
import { FIG_COL, JOINT } from './rig.ts';

const ZERO: Vec3 = [0, 0, 0];

export type FigureOpts = {
  /** low level of detail: fewer segments, no `fine` details, no glowing eyes */
  lod?: boolean;
  /** default lumpiness of tubes */
  lump?: number;
};
/** Tube radius: constant or a profile over t in [0, 1]. */
export type Radius = number | ((t: number) => number);
/** Vertex paint for one-piece limbs: [r, g, b, skin]. */
export type Paint = (x: number, y: number, z: number) => readonly [number, number, number, number];
export type FigRagOpts = RagOpts & { rot?: Vec3 };

/**
 * Raw primitives. They are arrow properties so a body builder may destructure them (`const { B, T } = F`).
 * part = rig part id, col = vertex colour, skin = aSkin flag (0 cloth, 1 skin, 2 glowing eyes).
 */
export class Prims {
  readonly lo: boolean;
  readonly lump: number;
  readonly C = FIG_COL;
  readonly J = JOINT;
  readonly parts: THREE.BufferGeometry[] = [];

  constructor(opt: FigureOpts = {}) {
    this.lo = !!opt.lod;
    this.lump = opt.lump ?? 0.04;
  }

  /** Tube along pts. */
  T = (pts: readonly Vec3[], r: Radius, part: number, col: Rgb, skin = 0, o: TubeOpts = {}): void => {
    const lo = this.lo;
    const geo = tubeGeo(pts, typeof r === 'function' ? r : () => r, {
      tub: lo ? Math.min(3, o.tub ?? 6) : (o.tub ?? 6),
      rad: lo ? 5 : (o.rad ?? 8),
      lump: o.lump ?? this.lump,
      freq: o.freq ?? 6,
      sx: o.sx ?? 1,
      sz: o.sz ?? 1,
      cap0: o.cap0 ?? true,
      cap1: o.cap1 ?? true,
      seed: o.seed ?? 0,
    });
    this.parts.push(tag(geo, part, col, skin));
  };

  /** Tube with per-vertex paint (one continuous limb). */
  TC = (pts: readonly Vec3[], r: (t: number) => number, part: number, paint: Paint, o: TubeOpts = {}): void => {
    const lo = this.lo;
    const geo = tubeGeo(pts, r, {
      tub: lo ? 5 : (o.tub ?? 12),
      rad: lo ? 5 : (o.rad ?? 9),
      lump: o.lump ?? this.lump,
      freq: 6,
      seed: o.seed ?? 0,
      e: o.e ?? 0.035,
      cap1: o.cap1 ?? true,
    });
    this.parts.push(tagBy(geo, part, paint));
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
      lo ? Math.min(res[0], 7) : res[0],
      lo ? Math.min(res[1], 5) : res[1],
    );
    this.parts.push(tag(xf(blob, p), part, col, skin));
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
    this.parts.push(tag(xf(blobGeo(fn, lo ? 8 : res[0], lo ? 6 : res[1]), p, r), part, col, skin));
  };

  box = (w: number, h: number, d: number, p: Vec3, part: number, col: Rgb, r: Vec3 = ZERO): void => {
    this.parts.push(tag(xf(roughBox(w, h, d, 0.006, this.lo ? 1 : 2), p, r), part, col, 0));
  };

  beam = (a: Vec3, b: Vec3, w: number, h: number, part: number, col: Rgb): void => {
    this.parts.push(tag(beamGeo(a, b, w, h, 0), part, col, 0));
  };

  /** Hanging shell of revolution (skirts, sleeve ends, hoods) from p down by h. */
  rag = (r0: number, r1: number, h: number, p: Vec3, part: number, col: Rgb, o: FigRagOpts = {}): void => {
    const lo = this.lo;
    const g = ragGeo(r0, r1, h, { ...o, seg: lo ? 7 : (o.seg ?? 14), rows: lo ? 1 : (o.rows ?? 3) });
    this.parts.push(tag(xf(g, p, o.rot ?? ZERO), part, col, 0));
  };

  /** Any geometry, transformed and tagged. */
  put = (geo: THREE.BufferGeometry, p: Vec3, part: number, col: Rgb, r: Vec3 = ZERO): void => {
    this.parts.push(tag(xf(geo, p, r), part, col, 0));
  };

  /** Details skipped in the low LOD. */
  fine = (fn: () => void): void => {
    if (!this.lo) fn();
  };
}
