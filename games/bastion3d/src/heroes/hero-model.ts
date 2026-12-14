// Hero (守夜人) figure: plate over a dark gambeson, layered crimson cloak and mantle, deep hood, ember-lit gear.
import { FIG_COL, type Figure, figureGeo, figureRig } from '@wc3dev/figure';
import type { Vec3 } from '@wc3dev/procgeo';
import type * as THREE from 'three/webgpu';
import { HERO_BUILDS } from '../data/hero-builds.ts';
import { arbalest, boltCase, lantern } from './hero-gear.ts';
import { HCOL, HSKIN } from './hero-look.ts';

const H = HSKIN;

/** Deep hood: a shell drawn forward into a soft peak at the back, its opening framed by a dark rim. */
function hood(F: Figure): void {
  const p: Vec3 = [0, 1.65, 0.03];
  const shell = (v: THREE.Vector3): void => {
    let Z = v.z;
    if (Z > 0.45) Z = 0.45 + (Z - 0.45) * 0.15;
    const peak = Math.max(0, -v.z) * Math.max(0, v.y) * 0.25;
    v.set(v.x * 0.135, v.y * 0.15 + peak * 0.2, Z * 0.15 - peak * 0.1);
  };
  F.D(shell, p, 1, HCOL.cloak, H.cloth, [18, 14]);
  const drape = { open: 1.9, sz: 0.85, seg: 18, rows: 2, jag: 0.02, folds: 6, foldAmp: 0.01 };
  F.rag(0.12, 0.2, 0.17, [0, 1.62, -0.025], 0, HCOL.cloak, drape);
  F.fine(() => {
    const rim: Vec3[] = Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2;
      return [Math.sin(a) * 0.112, p[1] + 0.005 + Math.cos(a) * 0.128, p[2] + 0.07 - 0.015 * Math.cos(a)];
    });
    F.T(rim, 0.016, 1, HCOL.lining, H.cloth, { tub: 16, rad: 5, lump: 0.1, closed: true });
  });
}

/** Weathered face under the hood: stubbled jaw, a scar, faint ember eyes. */
function face(F: Figure): void {
  const sk = FIG_COL.skin;
  F.neck({ col: sk });
  F.head({ col: sk, brow: HCOL.hair });
  F.hair({ col: HCOL.hair });
  F.fine(() => {
    F.B([0.075, 0.045, 0.06], [0, 1.575, 0.075], 1, HCOL.hair, H.cloth, 0.25, [10, 7]);
    F.B([0.035, 0.012, 0.012], [0, 1.6, 0.13], 1, HCOL.hair, H.cloth, 0.2, [7, 4]);
    F.beam([0.045, 1.67, 0.128], [0.06, 1.62, 0.124], 0.004, 0.006, 1, [0.25, 0.1, 0.08], H.skin);
    for (const sx of [-1, 1])
      F.B([0.006, 0.006, 0.004], [sx * 0.038, 1.652, 0.141], 1, FIG_COL.white, H.eye, 0, [5, 4]);
  });
}

/** Crimson mantle over the shoulders with a fur collar, under the hood. */
function mantle(F: Figure): void {
  F.rag(0.16, 0.31, 0.3, [0, 1.52, -0.005], 0, HCOL.cloak, {
    open: 0.7,
    jag: 0.05,
    sz: 0.78,
    seg: 18,
    rows: 3,
    seed: 5,
  });
  const fur: Vec3[] = Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * Math.PI * 2;
    return [Math.sin(a) * 0.15, 1.5 + 0.02 * Math.cos(a), Math.cos(a) * 0.13];
  });
  F.T(fur, 0.045, 0, HCOL.fur, H.cloth, { tub: 20, rad: 7, lump: 0.35, freq: 14, closed: true });
}

/** Steel cuirass, chest emblem (brass ring round an ember eye), crossed straps, faulds and a split tabard. */
function body(F: Figure): void {
  F.torso({ col: HCOL.plate, skin: H.metal, w: 0.21, h: 0.28, d: 0.14, chest: 0.22, lump: 0.02 });
  F.hips({ col: HCOL.pants });
  F.gorget({ col: HCOL.plate, trim: HCOL.brass, skin: H.metal });
  F.fine(() => {
    const ring: Vec3[] = Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * Math.PI * 2;
      return [Math.sin(a) * 0.05, 1.31 + Math.cos(a) * 0.05, 0.172 - 0.01 * Math.abs(Math.sin(a))];
    });
    F.T(ring, 0.011, 0, HCOL.brass, H.metal, { tub: 14, rad: 5, lump: 0, closed: true });
    F.B([0.026, 0.017, 0.01], [0, 1.31, 0.175], 0, HCOL.ember, H.glow, 0, [8, 6]);
  });
  F.strap({ sx: 1, col: HCOL.leather, w: 0.034 });
  F.rag(0.195, 0.225, 0.17, [0, 1.03, 0], 0, HCOL.plate, { rows: 2, seg: 16, sz: 0.74, skin: H.metal });
  F.skirt({
    col: HCOL.cloak,
    y0: 0.98,
    h: 0.46,
    r0: 0.2,
    r1: 0.27,
    open: 0.55,
    jag: 0.035,
    seed: 9,
    flare: 0.04,
    folds: 8,
    foldAmp: 0.015,
  });
  F.belt({ col: HCOL.leather, buckle: HCOL.brass, w: 0.2, d: 0.145 });
  F.fine(() => {
    F.pouch({ p: [0.13, 0.94, 0.12], col: HCOL.leather });
    F.pouch({ p: [-0.05, 0.93, -0.16], col: HCOL.leather, s: 1.2 });
  });
}

function limbs(F: Figure): void {
  for (const s of [1, -1]) {
    F.arm(s, { col: HCOL.dark, skin: FIG_COL.skin, glove: HCOL.plate, gloveSkin: H.metal, cuff: HCOL.leather });
    F.bracer(s, { col: HCOL.plate, strap: HCOL.brass, skin: H.metal });
    F.pauldron(s, { col: HCOL.plate, trim: HCOL.brass, skin: H.metal, s: s > 0 ? 1.12 : 1 });
    F.leg(s, {
      col: HCOL.pants,
      skin: FIG_COL.skin,
      boot: HCOL.leather,
      bootH: 0.34,
      cuff: HCOL.brass,
      bootSkin: H.leather,
    });
    F.knee(s, { col: HCOL.plate, skin: H.metal });
  }
}

const heroB = (F: Figure): void => {
  body(F);
  mantle(F);
  face(F);
  hood(F);
  limbs(F);
  F.cape({ col: HCOL.cloak, lining: HCOL.lining, h: 1.3, r0: 0.21, r1: 0.4, open: 3.0, jag: 0.07, foldAmp: 0.045 });
  lantern(F);
  boltCase(F);
  arbalest(F);
};
/** watchman proportions (data/hero-builds.ts): posing pivots `.piv`, rest map `.map` for gear anchors. */
export const HERO_RIG = figureRig(HERO_BUILDS.watchman);
export const heroGeo = figureGeo(heroB, { blend: true, ao: true, rig: HERO_RIG });
export const heroLo = figureGeo(heroB, { lod: 2, blend: true, rig: HERO_RIG });
