// Lich King (巫妖王) figure: sculpted Crown of Domination with razor cyan soul-eyes & flowing frost-silver locks,
// layered wolf-fur mantle & saronite gorget, skull-crested dreadplate cuirass with etched runes, horned skull
// pauldrons, tattered war-cape (PART.cape) and the iconic bevelled barbed Frostmourne runeblade (PART.weapon).
import { type Figure, figureGeo, JOINT, PART, WEAPON_PART as W } from '@wc3dev/figure';
import * as THREE from 'three/webgpu';
import { HSKIN as K, LCOL } from './hero-look.ts';

/** Rest-space Frostmourne tip offset below the right hand grip (m), measured by pose tests. */
export const LICH_GEAR = { tipDrop: 1.24, tipFwd: 0.04 } as const;

/** Sculpted miniature skull crest (cranium, angular brow, cheek flanges & dark jaw) placed on chest/belt/pauldrons. */
function skullCrest(F: Figure, p: readonly [number, number, number], s: number, part: number, glowEyes = true): void {
  F.fine(() => {
    const [x, y, z] = p;
    F.B([0.046 * s, 0.042 * s, 0.034 * s], [x, y + 0.01 * s, z], part, LCOL.bone, K.metal, 0.08, [7, 5]);
    F.box(0.062 * s, 0.018 * s, 0.03 * s, [x, y + 0.022 * s, z + 0.014 * s], part, LCOL.silver, [0.18, 0, 0], K.metal);
    F.box(0.04 * s, 0.028 * s, 0.026 * s, [x, y - 0.028 * s, z + 0.008 * s], part, LCOL.bone, [0, 0, 0], K.metal);
    for (const sx of [-1, 1]) {
      F.B(
        [0.011 * s, 0.007 * s, 0.007 * s],
        [x + sx * 0.018 * s, y + 0.006 * s, z + 0.03 * s],
        part,
        glowEyes ? LCOL.frost : LCOL.dark,
        glowEyes ? K.glow : K.metal,
        0,
        [5, 4],
      );
    }
  });
}

function crownSpires(F: Figure): void {
  // Tall central obsidian-silver blade spire + flanking crown horns forming the unmistakable Arthas silhouette
  F.put(new THREE.ConeGeometry(0.032, 0.34, 4), [0, 1.9, 0.056], PART.head, LCOL.silver, [0.12, 0.78, 0], K.metal);
  for (const sx of [-1, 1]) {
    F.put(
      new THREE.ConeGeometry(0.026, 0.27, 4),
      [sx * 0.072, 1.855, 0.042],
      PART.head,
      LCOL.plate,
      [0.08, 0.78, -sx * 0.22],
      K.metal,
    );
    F.put(
      new THREE.ConeGeometry(0.024, 0.24, 4),
      [sx * 0.118, 1.815, -0.008],
      PART.head,
      LCOL.silver,
      [-0.1, 0.78, -sx * 0.46],
      K.metal,
    );
    F.put(
      new THREE.ConeGeometry(0.02, 0.19, 4),
      [sx * 0.112, 1.745, -0.078],
      PART.head,
      LCOL.plate,
      [-0.5, 0.78, -sx * 0.78],
      K.metal,
    );
    // Angled heavy V-brow visor + flaring cheek-blades + razor-narrow blazing soul-eye slits
    F.box(
      0.078,
      0.026,
      0.045,
      [sx * 0.046, 1.695, 0.116],
      PART.head,
      LCOL.silver,
      [0.18, -sx * 0.16, -sx * 0.24],
      K.metal,
    );
    F.box(0.03, 0.165, 0.068, [sx * 0.104, 1.59, 0.065], PART.head, LCOL.silver, [0.12, 0, sx * 0.18], K.metal);
    F.box(0.03, 0.01, 0.012, [sx * 0.042, 1.662, 0.128], PART.head, LCOL.frost, [0, -sx * 0.18, -sx * 0.22], K.eye);
  }
}

/** Shadowed visage beneath the Crown of Domination: angular warhelm, brow frost gem, narrow soul-eyes & white hair. */
function crownHead(F: Figure): void {
  F.neck({ col: LCOL.dark });
  F.head({ col: LCOL.dark, brow: LCOL.dark });
  F.put(
    new THREE.CylinderGeometry(0.112, 0.126, 0.19, 8),
    [0, 1.675, 0.004],
    PART.head,
    LCOL.plate,
    [0, 0.39, 0],
    K.metal,
  );
  F.B([0.118, 0.052, 0.118], [0, 1.755, 0.004], PART.head, LCOL.plate, K.metal, 0.05, [8, 5]);
  crownSpires(F);
  F.put(new THREE.OctahedronGeometry(0.02, 0), [0, 1.735, 0.128], PART.head, LCOL.frost, [0, 0, 0], K.glow);
  F.fine(() => {
    F.box(0.018, 0.105, 0.024, [0, 1.635, 0.132], PART.head, LCOL.silver, [0, 0, 0], K.metal);
    // Flowing pale Arthas hair locks streaming from beneath the helm onto the mantle
    for (const sx of [-1, 1]) {
      for (const zOff of [-0.04, -0.09]) {
        F.T(
          [
            [sx * 0.082, 1.59, zOff],
            [sx * 0.125, 1.49, zOff - 0.03],
            [sx * 0.145, 1.38, zOff - 0.01],
          ],
          (t) => 0.02 * (1 - 0.55 * t),
          PART.head,
          LCOL.hair,
          K.cloth,
          { tub: 4, rad: 4, lump: 0.14 },
        );
      }
    }
  });
}

/** Layered dark-silver frost-wolf fur mantle nestled into an armored iron gorget collar. */
function furMantle(F: Figure): void {
  F.fine(() => {
    F.gorget({ col: LCOL.plate, trim: LCOL.silver, skin: K.metal });
    const n = 10;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI * 0.92 + (i / (n - 1)) * Math.PI * 1.84;
      const x = Math.sin(a) * 0.21;
      const z = Math.cos(a) * 0.125 - 0.025;
      F.B([0.072, 0.044, 0.056], [x, 1.495 - Math.abs(x) * 0.08, z], PART.torso, LCOL.fur, K.cloth, 0.34, [6, 5]);
    }
  });
}

/** Heavy runed saronite dreadplate torso, skull sternum plate, razor etched runes, skull belt & war-cape. */
function dreadBody(F: Figure): void {
  F.torso({ col: LCOL.dark, skin: K.metal, w: 0.23, h: 0.3, d: 0.15, chest: 0.25, lump: 0.01 });
  F.fine(() => F.cuirass({ col: LCOL.plate, trim: LCOL.silver, skin: K.metal, w: 0.255, h: 0.305, d: 0.174 }));
  F.hips({ col: LCOL.dark });
  furMantle(F);
  // Sculpted horned chest skull boss + razor-thin recessed frost rune ribs (no bulky flat slabs)
  skullCrest(F, [0, 1.33, 0.165], 1.12, PART.torso, true);
  F.box(0.012, 0.14, 0.016, [0, 1.22, 0.166], PART.torso, LCOL.frost, [0, 0, 0], K.glow);
  for (const sx of [-1, 1]) {
    F.box(0.11, 0.016, 0.02, [sx * 0.085, 1.375, 0.156], PART.torso, LCOL.silver, [0, -sx * 0.22, sx * 0.22], K.metal);
    F.box(0.088, 0.011, 0.015, [sx * 0.068, 1.255, 0.162], PART.torso, LCOL.frost, [0, -sx * 0.18, sx * 0.42], K.glow);
  }
  F.belt({ col: LCOL.dark, buckle: LCOL.silver, w: 0.24, d: 0.17 });
  skullCrest(F, [0, 1.03, 0.178], 0.92, PART.torso, false);
  F.skirt({
    col: LCOL.cloak,
    y0: 1.0,
    h: 0.56,
    r0: 0.22,
    r1: 0.33,
    open: 0.95,
    jag: 0.045,
    seed: 19,
    flare: 0.06,
    folds: 8,
    foldAmp: 0.025,
  });
  F.tassets({ col: LCOL.plate, trim: LCOL.silver, h: 0.27 });
  F.cape({ col: LCOL.cloak, lining: LCOL.lining, h: 1.24, r0: 0.19, r1: 0.4, open: 3.6, jag: 0.12, foldAmp: 0.05 });
}

/** Towering spiked dreadlord pauldrons with curved horns, skull bosses, spiked frost gauntlets & greaves. */
function dreadLimbs(F: Figure): void {
  for (const s of [1, -1]) {
    F.arm(s, { col: LCOL.plate, skin: LCOL.dark, glove: LCOL.plate, gloveSkin: K.metal, cuff: LCOL.silver });
    F.bracer(s, { col: LCOL.plate, strap: LCOL.silver, skin: K.metal });
    F.pauldron(s, { col: LCOL.plate, trim: LCOL.silver, skin: K.metal, lames: 4, s: 1.5 });
    const armP = s > 0 ? PART.armL : PART.armR;
    // Swept curved saronite shoulder tusks + sculpted skull emblem + fine cyan rune line
    F.T(
      [
        [s * 0.28, 1.5, 0.01],
        [s * 0.39, 1.58, 0.02],
        [s * 0.44, 1.71, -0.01],
      ],
      (t) => 0.032 * (1 - 0.85 * t),
      armP,
      LCOL.silver,
      K.metal,
      { tub: 5, rad: 5, lump: 0.04 },
    );
    F.put(
      new THREE.ConeGeometry(0.024, 0.17, 4),
      [s * 0.34, 1.49, -0.085],
      armP,
      LCOL.plate,
      [-0.38, 0, -s * 0.95],
      K.metal,
    );
    skullCrest(F, [s * 0.345, 1.435, 0.062], 0.85, armP, true);
    F.box(0.014, 0.01, 0.095, [s * 0.32, 1.525, 0.01], armP, LCOL.frost, [0, 0, -s * 0.35], K.glow);
    F.leg(s, { col: LCOL.dark, skin: LCOL.dark, boot: LCOL.plate, bootH: 0.45, cuff: LCOL.silver, bootSkin: K.metal });
    F.knee(s, { col: LCOL.silver, skin: K.metal });
  }
}

/** Half-width profile of Frostmourne's edge from guard (0) down to tip: wicked curved barbs & notched runeblade. */
const EDGE: readonly (readonly [number, number])[] = [
  [0.046, 0],
  [0.072, -0.04],
  [0.124, -0.075],
  [0.074, -0.11],
  [0.062, -0.16],
  [0.068, -0.3],
  [0.044, -0.335],
  [0.062, -0.37],
  [0.058, -0.58],
  [0.04, -0.615],
  [0.054, -0.65],
  [0.046, -0.92],
  [0, -1.12],
];

/** Bevelled extruded blade outline (shape x -> figure z, shape y -> figure y), `depth` thick along figure x. */
function bladeGeo(edge: readonly (readonly [number, number])[], k: number, depth: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-edge[0][0] * k, edge[0][1]);
  for (const [w, y] of edge) s.lineTo(w * k, y);
  for (let i = edge.length - 2; i >= 0; i--) s.lineTo(-edge[i][0] * k, edge[i][1]);
  const g = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.6,
    bevelSize: 0.006,
    bevelSegments: 1,
  });
  g.translate(0, 0, -depth / 2);
  return g;
}

function frostmourneBlade(F: Figure, X: number, h: number, Z: number): void {
  const y0 = h - 0.12;
  if (F.lo) {
    F.box(0.02, 1.08, 0.11, [X, y0 - 0.54, Z], W, LCOL.steel, [0, 0, 0], K.metal);
    return;
  }
  F.put(bladeGeo(EDGE, 1, 0.006), [X, y0, Z], W, LCOL.steel, [0, Math.PI / 2, 0], K.metal);
  F.put(bladeGeo(EDGE, 0.42, 0.016), [X, y0 - 0.01, Z], W, LCOL.plate, [0, Math.PI / 2, 0], K.metal);
  F.box(0.028, 0.78, 0.01, [X, y0 - 0.54, Z], W, LCOL.frost, [0, 0, 0], K.glow);
  for (let i = 0; i < 6; i++) {
    const y = y0 - 0.2 - i * 0.135;
    F.box(0.03, 0.009, 0.032, [X, y, Z], W, LCOL.frost, [0.35 * (i % 2 ? 1 : -1), 0, 0], K.glow);
  }
}

/** Frostmourne (霜之哀伤): horned ram-skull crossguard, bevelled barbed dark-steel runeblade & blazing cyan runes. */
function frostmourne(F: Figure): void {
  const [X, h, Z] = JOINT.hand(-1);
  F.T(
    [
      [X, h + 0.28, Z],
      [X, h - 0.06, Z],
    ],
    0.022,
    W,
    LCOL.leather,
    K.leather,
    { tub: 3, rad: 6, lump: 0.1 },
  );
  F.put(new THREE.OctahedronGeometry(0.036, 0), [X, h + 0.31, Z], W, LCOL.frost, [0, 0, 0], K.glow);
  F.put(new THREE.TorusGeometry(0.038, 0.011, 4, 8), [X, h + 0.31, Z], W, LCOL.silver, [0, Math.PI / 2, 0], K.metal);
  F.B([0.048, 0.056, 0.046], [X, h - 0.09, Z], W, LCOL.bone, K.metal, 0.06, [7, 5]);
  F.fine(() => {
    for (const sz of [-1, 1]) {
      F.B([0.01, 0.008, 0.007], [X + 0.044, h - 0.08, Z + sz * 0.018], W, LCOL.frost, K.glow, 0, [5, 4]);
    }
  });
  for (const sz of [-1, 1]) {
    F.T(
      [
        [X, h - 0.07, Z + sz * 0.03],
        [X, h - 0.015, Z + sz * 0.125],
        [X, h - 0.085, Z + sz * 0.21],
        [X, h - 0.18, Z + sz * 0.195],
      ],
      (t) => 0.03 * (1 - 0.72 * t),
      W,
      LCOL.silver,
      K.metal,
      { tub: 6, rad: 5, lump: 0.06 },
    );
  }
  frostmourneBlade(F, X, h, Z);
}

const lichB = (F: Figure): void => {
  dreadBody(F);
  crownHead(F);
  dreadLimbs(F);
  frostmourne(F);
};

export const lichGeo = figureGeo(lichB);
export const lichLo = figureGeo(lichB, { lod: 2 });
