// Iron guard (铸铁守卫) figure: heavy cast-iron plate over mail, closed great helm with an ember slit, a war hammer
// (rig part 6, head hanging down the right arm) and a kite shield strapped to the left forearm (rig part 7).
import { FIG_COL, type Figure, figureGeo, figureRig, JOINT, PART, WEAPON_PART as W } from '@wc3dev/figure';
import type { Vec3 } from '@wc3dev/procgeo';
import * as THREE from 'three/webgpu';
import { HERO_BUILDS } from './data/hero-builds.ts';
import { GCOL, HCOL, HSKIN as K } from './hero-look.ts';

/** Rest-space gear points the pose tests measure: hammer head drop below the grip (m), shield centre and its
 *  outward normal (+x) on the left forearm. */
export const GUARD_GEAR = { headDrop: 0.62, shield: [0.33, 1.0, 0] } as const satisfies {
  headDrop: number;
  shield: Vec3;
};

/** Great helm: flat-topped barrel, swept forged-iron crown horns, blazing ember eye slit and bronze ridge crest. */
function helm(F: Figure): void {
  const p: Vec3 = [0, 1.65, 0.02];
  const barrel = (v: THREE.Vector3): void => {
    const top = Math.min(1, v.y * 1.35);
    v.set(v.x * 0.125, top * 0.138, v.z * 0.132 + Math.max(0, v.z) * 0.016);
  };
  F.D(barrel, p, PART.head, GCOL.iron, K.metal, [18, 12]);
  F.box(0.21, 0.024, 0.032, [0, 1.678, 0.152], PART.head, GCOL.bronze, [0, 0, 0], K.metal);
  F.box(0.17, 0.018, 0.014, [0, 1.654, 0.154], PART.head, HCOL.ember, [0, 0, 0], K.eye);
  F.box(0.026, 0.068, 0.25, [0, 1.81, 0.0], PART.head, GCOL.bronze, [0, 0, 0], K.metal);
  for (const sx of [-1, 1]) {
    F.T(
      [
        [sx * 0.095, 1.72, 0.04],
        [sx * 0.175, 1.81, 0.01],
        [sx * 0.155, 1.91, -0.05],
      ],
      (t) => 0.026 * (1 - 0.72 * t),
      PART.head,
      GCOL.ironHi,
      K.metal,
      { tub: 5, rad: 6, lump: 0 },
    );
  }
  F.fine(() => {
    F.box(0.018, 0.13, 0.03, [0, 1.6, 0.152], PART.head, GCOL.ironHi, [0.05, 0, 0], K.metal);
    for (let i = 0; i < 4; i++)
      for (const sx of [-1, 1]) F.box(0.006, 0.006, 0.005, [sx * 0.04, 1.6 - i * 0.022, 0.15], PART.head, FIG_COL.dark);
  });
}

/** Barrel cuirass with a bronze-rimmed ember crest, mail skirt, tassets, gorget and a short surcoat. */
function body(F: Figure): void {
  F.torso({ col: GCOL.mail, skin: K.metal, w: 0.23, h: 0.29, d: 0.15, chest: 0.24, lump: 0.02 });
  F.hips({ col: GCOL.coat });
  F.cuirass({ col: GCOL.iron, trim: GCOL.bronze, emblem: HCOL.ember, emblemGlow: true, w: 0.24, h: 0.28, d: 0.16 });
  F.gorget({ col: GCOL.ironHi, trim: GCOL.bronze, skin: K.metal });
  F.rag(0.21, 0.25, 0.32, [0, 1.0, 0], PART.torso, GCOL.mail, { rows: 2, seg: 16, sz: 0.74, jag: 0.01, skin: K.metal });
  F.skirt({ col: GCOL.coat, y0: 0.98, h: 0.42, r0: 0.22, r1: 0.28, open: 1.4, jag: 0.03, seed: 7, folds: 6 });
  F.tassets({ col: GCOL.iron, trim: GCOL.bronze, h: 0.24 });
  F.belt({ col: GCOL.leather, buckle: GCOL.bronze, w: 0.22, d: 0.16 });
}

function limbs(F: Figure): void {
  for (const s of [1, -1]) {
    F.arm(s, { col: GCOL.mail, skin: FIG_COL.skin, glove: GCOL.iron, gloveSkin: K.metal, cuff: GCOL.bronze });
    F.bracer(s, { col: GCOL.iron, strap: GCOL.bronze, skin: K.metal });
    F.pauldron(s, { col: GCOL.iron, trim: GCOL.bronze, skin: K.metal, lames: 4, s: 1.35 });
    const armP = s > 0 ? PART.armL : PART.armR;
    F.box(0.06, 0.03, 0.11, [s * 0.29, 1.54, 0], armP, HCOL.ember, [0, 0, -s * 0.35], K.glow);
    F.leg(s, { col: GCOL.mail, skin: FIG_COL.skin, boot: GCOL.iron, bootH: 0.4, cuff: GCOL.bronze, bootSkin: K.metal });
    F.knee(s, { col: GCOL.ironHi, skin: K.metal });
  }
}

/** War hammer: a long haft through the right fist, a squared iron head with bronze bands and ember-hot faces. */
function hammer(F: Figure): void {
  const [X, h, Z] = JOINT.hand(-1);
  const y = h - GUARD_GEAR.headDrop;
  F.T(
    [
      [X, h + 0.14, Z],
      [X, y, Z],
    ],
    0.022,
    W,
    GCOL.wood,
    K.leather,
    { tub: 2, rad: 6, lump: 0 },
  );
  F.box(0.12, 0.13, 0.3, [X, y, Z], W, GCOL.iron, [0, 0, 0], K.metal);
  F.box(0.135, 0.145, 0.035, [X, y, Z + 0.16], W, HCOL.ember, [0, 0, 0], K.glow);
  F.box(0.1, 0.11, 0.06, [X, y, Z - 0.17], W, GCOL.ironHi, [0, 0, 0], K.metal);
  F.fine(() => {
    for (const dz of [-0.09, 0.09]) F.box(0.13, 0.14, 0.02, [X, y, Z + dz], W, GCOL.bronze, [0, 0, 0], K.metal);
    F.put(new THREE.ConeGeometry(0.03, 0.08, 6), [X, y + 0.1, Z], W, GCOL.ironHi, [0, 0, 0], K.metal);
    F.T(
      [
        [X, h + 0.08, Z],
        [X, h - 0.12, Z],
      ],
      0.026,
      W,
      GCOL.leather,
      K.leather,
      { tub: 1, rad: 6, lump: 0.2 },
    );
    F.B([0.03, 0.03, 0.03], [X, h + 0.16, Z], W, GCOL.bronze, K.metal, 0, [8, 6]);
  });
}

/** Kite shield on the left forearm's outer face: curved iron plate, bronze rim, boss and an ember anvil crest. */
function shield(F: Figure): void {
  const [cx, cy, cz] = GUARD_GEAR.shield;
  const P = PART.forearmL;
  const kite = (v: THREE.Vector3): void => {
    const y = v.y < 0 ? v.y * 0.36 : v.y * 0.25;
    const w = 0.22 * (v.y < 0 ? 1 + v.y * 0.75 : 1);
    const z = v.z * w;
    v.set(v.x * 0.025 - z * z * 1.2, y, z);
  };
  F.D(kite, [cx, cy, cz], P, GCOL.iron, K.metal, [10, 18]);
  F.B([0.04, 0.06, 0.06], [cx + 0.025, cy + 0.03, cz], P, GCOL.bronze, K.metal, 0, [10, 8]);
  F.fine(() => {
    const rim: Vec3[] = Array.from({ length: 20 }, (_, i) => {
      const a = (i / 20) * Math.PI * 2;
      const v = new THREE.Vector3(0, Math.cos(a), Math.sin(a));
      kite(v);
      return [cx + v.x + 0.012, cy + v.y, cz + v.z];
    });
    F.T(rim, 0.013, P, GCOL.bronze, K.metal, { tub: 20, rad: 4, lump: 0, closed: true });
    F.box(0.012, 0.16, 0.035, [cx + 0.03, cy - 0.09, cz], P, HCOL.ember, [0, 0, 0], K.glow);
    F.box(0.012, 0.035, 0.12, [cx + 0.03, cy - 0.02, cz], P, HCOL.ember, [0, 0, 0], K.glow);
    F.beam([cx - 0.03, cy + 0.1, cz], [cx - 0.08, cy - 0.12, cz], 0.02, 0.02, P, GCOL.leather, K.leather);
  });
}

const guardB = (F: Figure): void => {
  body(F);
  F.neck({ col: FIG_COL.skin });
  helm(F);
  limbs(F);
  F.cape({ col: HCOL.cloak, lining: GCOL.bronze, h: 1.15, r0: 0.23, r1: 0.42, open: 2.9, jag: 0.06, foldAmp: 0.04 });
  hammer(F);
  shield(F);
};
/** iron proportions (data/hero-builds.ts): posing pivots `.piv`, rest map `.map` for gear anchors. */
export const GUARD_RIG = figureRig(HERO_BUILDS.iron);
export const guardGeo = figureGeo(guardB, { blend: true, ao: true, rig: GUARD_RIG });
export const guardLo = figureGeo(guardB, { lod: 2, blend: true, rig: GUARD_RIG });
