// Tree geometry: fir trunks with alpha-card branch whorls, and a bare dead tree.
import { rng, TAU } from '@wc3dev/core';
import { merge, tubeGeo, V3, type Vec3 } from '@wc3dev/procgeo';
import * as THREE from 'three/webgpu';

/** Growing index / attribute lists for the branch cards. */
class Cards {
  readonly pos: number[] = [];
  readonly nrm: number[] = [];
  readonly uv: number[] = [];
  readonly idx: number[] = [];
  /** Card segments along / across the branch (the distant LOD uses fewer). */
  private readonly nu: number;
  private readonly nv: number;
  constructor(nu = 3, nv = 2) {
    this.nu = nu;
    this.nv = nv;
  }
  private vert(x: number, y: number, z: number, n: THREE.Vector3, u: number, v: number): void {
    this.pos.push(x, y, z);
    this.nrm.push(n.x, n.y, n.z);
    this.uv.push(u, v);
  }
  /** Drooping horizontal branch card ((nu + 1) x (nv + 1) vertices) from (ox, oy, oz) along angle `ang`. */
  card(ox: number, oy: number, oz: number, ang: number, L: number, W: number, droop: number, tilt = 0): void {
    const { nu, nv } = this;
    const [dx, dz] = [Math.cos(ang), Math.sin(ang)];
    const base = this.pos.length / 3;
    for (let i = 0; i <= nu; i++) {
      const t = i / nu;
      const along = 0.05 + t * L;
      const y = oy - droop * t * t * L + tilt * t * L;
      const n = new V3(dx * (0.35 + t), 1.0, dz * (0.35 + t)).normalize();
      for (let j = 0; j <= nv; j++) {
        const s = (j / nv - 0.5) * W;
        this.vert(ox + dx * along - dz * s, y + Math.abs(s) * 0.28, oz + dz * along + dx * s, n, t, j / nv);
      }
    }
    for (let i = 0; i < nu; i++)
      for (let j = 0; j < nv; j++) {
        const a = base + i * (nv + 1) + j;
        this.idx.push(a, a + nv + 1, a + 1, a + 1, a + nv + 1, a + nv + 2);
      }
  }
  /** Vertical card for the top shoot. */
  vcard(ang: number, y0: number, h: number, W: number): void {
    const [dx, dz] = [Math.cos(ang), Math.sin(ang)];
    const base = this.pos.length / 3;
    const n = new V3(dx * 0.4, 1.0, dz * 0.4).normalize();
    for (let i = 0; i <= 2; i++)
      for (let j = 0; j <= 1; j++) {
        const s = (j - 0.5) * W * (1 - (i / 2) * 0.4);
        this.vert(dx * s, y0 + (i / 2) * h, dz * s, n, 0.35 + (i / 2) * 0.6, j);
      }
    for (let i = 0; i < 2; i++) {
      const a = base + i * 2;
      this.idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.idx);
    return g;
  }
}

export interface PineGeo {
  fol: THREE.BufferGeometry;
  trunk: THREE.BufferGeometry;
  H: number;
}
/** Card segments (along, across) per LOD: 0 near, 1 far, 2 distant shadow proxy (flat cards, half the triangles). */
const CARD_SEGS = [
  [3, 2],
  [2, 1],
  [1, 1],
] as const;

/** Every n-th branch card is kept, n times as wide, per LOD: the distant shadow proxy keeps every other one. */
const CARD_EVERY = [1, 1, 2] as const;

/** `lod` > 0: coarser foliage from the same seed (same silhouette): fewer card segments, no inner layer. */
export function pineGeos(seed: number, whorls = 9, lod: 0 | 1 | 2 = 0): PineGeo {
  const r = rng(seed);
  const C = new Cards(...CARD_SEGS[lod]);
  const far = lod > 0;
  const H = 0.75 + whorls * 0.56;
  for (let w = 0; w < whorls; w++) {
    const f = w / whorls;
    const y = 0.75 + w * 0.56 + (r() - 0.5) * 0.12;
    const L = 2.05 * (1 - f) ** 0.9 + 0.3;
    const k = Math.max(4, 7 - Math.floor(w / 2));
    const off = r() * TAU;
    for (let i = 0; i < k; i++) {
      const a = off + (i / k) * TAU + (r() - 0.5) * 0.4;
      const LL = L * (0.8 + r() * 0.35);
      const droop = 0.18 + r() * 0.16;
      if (i % CARD_EVERY[lod]) continue;
      C.card(0, y, 0, a, LL, (LL * 0.72 + 0.2) * CARD_EVERY[lod], droop, 0.05);
      if (w < whorls - 2 && !far) C.card(0, y + 0.22, 0, a + Math.PI / k, LL * 0.62, LL * 0.5 + 0.15, 0.35, 0.12);
    }
  }
  C.vcard(0.3, H - 0.25, 0.75, 0.5);
  C.vcard(0.3 + Math.PI / 2, H - 0.25, 0.75, 0.5);
  const spine: Vec3[] = [
    [0, -0.3, 0],
    [0.04, H * 0.5, 0],
    [0, H + 0.2, 0],
  ];
  const trunk = tubeGeo(spine, (t) => 0.2 * (1 - t) + 0.03, { tub: 5, rad: 7, lump: 0.08, cap0: false });
  return { fol: C.geometry(), trunk, H };
}

/** Tube segments (along, around trunk, around branches) per LOD: 0 near, 1 far, 2 distant shadow proxy. */
const DEAD_SEGS = [
  [6, 8, 5],
  [3, 5, 3],
  [2, 4, 3],
] as const;

/** `lod` > 0: coarser tree from the same seed (same branches, fewer segments); 2 also drops the twigs. */
export function deadTreeGeo(lod: 0 | 1 | 2 = 0): THREE.BufferGeometry {
  const [tub, radTrunk, radBranch] = DEAD_SEGS[lod];
  const r = rng(77);
  const parts: THREE.BufferGeometry[] = [];
  const jitter = (sx: number, sy: number, y0 = -0.5): THREE.Vector3 =>
    new V3((r() - 0.5) * sx, (r() + y0) * sy, (r() - 0.5) * sx);
  function br(base: THREE.Vector3, dir: THREE.Vector3, len: number, rad: number, depth: number): void {
    const pts = [base.clone()];
    let p = base.clone();
    const d = dir.clone();
    for (let i = 1; i <= 3; i++) {
      d.add(jitter(0.6, 0.2)).normalize();
      p = p.clone().addScaledVector(d, len / 3);
      pts.push(p);
    }
    const spine = pts.map((v) => [v.x, v.y, v.z] as const);
    const o = { tub, rad: depth === 0 ? radTrunk : radBranch, lump: 0.15, freq: 3, cap0: lod === 0 && depth > 0 };
    if (lod < 2 || depth < 2) parts.push(tubeGeo(spine, (t) => rad * (1 - t * 0.75), o));
    if (depth >= 2) return;
    const c = new THREE.CatmullRomCurve3(pts);
    for (let i = 0; i < 3; i++) {
      const t = 0.5 + r() * 0.45;
      const side = d
        .clone()
        .add(jitter(1.8, 0.5, 0))
        .normalize();
      br(c.getPointAt(t), side, len * 0.55, rad * (1 - t * 0.7) * 0.7, depth + 1);
    }
  }
  br(new V3(0, -0.3, 0), new V3(0, 1, 0), 4.5, 0.28, 0);
  return merge(parts);
}
