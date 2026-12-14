// Guardsman (盾卫) figure: cobalt-blue infantry surcoat, silver sallet helm, forged broadsword and steel heater shield.
import { FIG_COL, type Figure, figureGeo, figureRig, JOINT, PART, WEAPON_PART as W } from '@wc3dev/figure';
import type { Rgb, Vec3 } from '@wc3dev/procgeo';
import * as THREE from 'three/webgpu';
import { HERO_BUILDS } from '../data/hero-builds.ts';
import { HSKIN as K } from '../heroes/hero-look.ts';

/** Rest-space shield centre on the left forearm (shared with pose.test.ts). */
export const GUARDSMAN_SHIELD: Vec3 = [0.33, 1.0, 0];
/** Heavy infantry rig shared by guardsman geometry and its pose material. */
export const GUARD_RIG = figureRig(HERO_BUILDS.iron);

/** Infantry palette: polished silver steel, royal cobalt tabard, bright heraldic white trim, oiled leather. */
const GM = {
  steel: [0.36, 0.4, 0.46],
  steelDark: [0.2, 0.23, 0.28],
  cobalt: [0.06, 0.16, 0.36],
  cobaltDark: [0.035, 0.09, 0.22],
  crest: [0.72, 0.75, 0.8],
  brass: [0.46, 0.34, 0.12],
  leather: [0.13, 0.08, 0.045],
  hair: [0.1, 0.07, 0.045],
} as const satisfies Record<string, Rgb>;

/** Open-faced infantry sallet helm with cheek guards and a silver crest comb (distinct from iron's closed helm). */
function salletHelm(F: Figure): void {
  const sk = FIG_COL.skin;
  F.neck({ col: sk });
  F.head({ col: sk, brow: GM.hair, beard: GM.hair });
  F.hat('kettle', { col: GM.steel, col2: GM.crest });
  F.box(0.022, 0.045, 0.22, [0, 1.79, -0.01], PART.head, GM.cobalt, [0, 0, 0], K.cloth);
  F.fine(() => {
    for (const sx of [-1, 1]) {
      F.box(0.018, 0.095, 0.075, [sx * 0.105, 1.62, 0.02], PART.head, GM.steelDark, [0, 0, sx * 0.14], K.metal);
    }
    F.box(0.16, 0.02, 0.04, [0, 1.7, 0.115], PART.head, GM.steel, [0.12, 0, 0], K.metal);
  });
}

/** Silver cuirass over a royal-cobalt tabard with a white cross emblem, steel tassets and belt. */
function body(F: Figure): void {
  F.torso({ col: GM.cobalt, skin: K.cloth, w: 0.2, h: 0.27, d: 0.13, chest: 0.2, lump: 0.02 });
  F.hips({ col: GM.cobaltDark });
  F.cuirass({ col: GM.steel, trim: GM.brass, w: 0.215, h: 0.255, d: 0.145 });
  F.gorget({ col: GM.steelDark, trim: GM.crest, skin: K.metal });
  F.box(0.036, 0.2, 0.012, [0, 1.27, 0.156], PART.torso, GM.crest, [0, 0, 0], K.cloth);
  F.box(0.13, 0.034, 0.012, [0, 1.31, 0.156], PART.torso, GM.crest, [0, 0, 0], K.cloth);
  F.skirt({ col: GM.cobalt, y0: 0.99, h: 0.36, r0: 0.19, r1: 0.25, open: 1.0, jag: 0.02, seed: 11, folds: 5 });
  F.tassets({ col: GM.steelDark, trim: GM.brass, h: 0.2 });
  F.belt({ col: GM.leather, buckle: GM.brass, w: 0.2, d: 0.145 });
}

function limbs(F: Figure): void {
  const sk = FIG_COL.skin;
  for (const s of [1, -1]) {
    F.arm(s, { col: GM.cobaltDark, skin: sk, glove: GM.steelDark, gloveSkin: K.metal, cuff: GM.brass, grip: true });
    F.bracer(s, { col: GM.steel, strap: GM.leather, skin: K.metal });
    F.pauldron(s, { col: GM.steel, trim: GM.brass, skin: K.metal, lames: 2, s: 1.02 });
    F.leg(s, { col: GM.cobaltDark, skin: sk, boot: GM.steelDark, bootH: 0.36, cuff: GM.brass, bootSkin: K.metal });
    F.knee(s, { col: GM.steel, skin: K.metal });
  }
}

/** Forged steel infantry broadsword held in the right hand (distinct from iron's heavy war hammer). */
function sword(F: Figure): void {
  const [X, h, Z] = JOINT.hand(-1);
  F.T(
    [
      [X, h + 0.09, Z],
      [X, h - 0.08, Z],
    ],
    0.018,
    W,
    GM.leather,
    K.leather,
    { tub: 2, rad: 6, lump: 0 },
  );
  F.box(0.03, 0.022, 0.21, [X, h - 0.09, Z], W, GM.brass, [0, 0, 0], K.metal);
  F.box(0.018, 0.56, 0.064, [X, h - 0.38, Z], W, GM.steel, [0, 0, 0], K.metal);
  F.put(new THREE.ConeGeometry(0.034, 0.12, 4), [X, h - 0.71, Z], W, GM.crest, [Math.PI, Math.PI / 4, 0], K.metal);
  F.fine(() => {
    F.box(0.022, 0.48, 0.018, [X, h - 0.36, Z], W, GM.crest, [0, 0, 0], K.metal);
    F.B([0.026, 0.026, 0.026], [X, h + 0.11, Z], W, GM.brass, K.metal, 0, [8, 6]);
  });
}

/** Royal-cobalt & silver heater shield strapped to the left forearm with a bold white heraldic cross. */
function heaterShield(F: Figure): void {
  const [cx, cy, cz] = GUARDSMAN_SHIELD;
  const P = PART.forearmL;
  const kite = (v: THREE.Vector3): void => {
    const y = v.y < 0 ? v.y * 0.32 : v.y * 0.22;
    const w = 0.2 * (v.y < 0 ? 1 + v.y * 0.72 : 1);
    const z = v.z * w;
    v.set(v.x * 0.022 - z * z * 1.1, y, z);
  };
  F.D(kite, [cx, cy, cz], P, GM.cobalt, K.metal, [10, 14]);
  F.box(0.014, 0.42, 0.044, [cx + 0.022, cy - 0.04, cz], P, GM.crest, [0, 0, 0], K.metal);
  F.box(0.014, 0.044, 0.28, [cx + 0.022, cy + 0.05, cz], P, GM.crest, [0, 0, 0], K.metal);
  F.B([0.032, 0.046, 0.046], [cx + 0.028, cy + 0.05, cz], P, GM.steel, K.metal, 0, [8, 6]);
  F.fine(() => {
    const rim: Vec3[] = Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2;
      const v = new THREE.Vector3(0, Math.cos(a), Math.sin(a));
      kite(v);
      return [cx + v.x + 0.01, cy + v.y, cz + v.z];
    });
    F.T(rim, 0.012, P, GM.steel, K.metal, { tub: 16, rad: 4, lump: 0, closed: true });
    F.beam([cx - 0.025, cy + 0.09, cz], [cx - 0.075, cy - 0.1, cz], 0.018, 0.018, P, GM.leather, K.leather);
  });
}

const guardsmanB = (F: Figure): void => {
  body(F);
  salletHelm(F);
  limbs(F);
  sword(F);
  heaterShield(F);
};

export const guardsmanGeo = figureGeo(guardsmanB, { blend: true, ao: true, rig: GUARD_RIG });
/** LOD 2 shadow proxy. */
export const guardsmanLo = figureGeo(guardsmanB, { lod: 2, blend: true, rig: GUARD_RIG });
