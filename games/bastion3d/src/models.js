// instanced crowd models (zombies, soldiers) and the procedural boss.
import './flow.ts'; // legacy: keeps the old file evaluation order until sim / render are split (migration step 3)
import * as THREE from 'three';
import { clamp, fbm3, lerp, noise3, rng, smooth, TAU } from '@wc3dev/core';
import { FIG_COL, FIG_PIV, figureGeo } from '@wc3dev/figure';
import { add, blobGeo, cone, joint, lumpy, spike, tubeGeo, V3 } from '@wc3dev/procgeo';
import { GU } from './util.js';
import { scene } from './render.js';
import { M } from './world.js';

// ---------------------------------------------------------------- crowd geometry (lib/figure.js)
export const ZPIV = FIG_PIV,
  SPIV = FIG_PIV;
const ZK = {
  shirt: [0.13, 0.11, 0.085],
  coat: [0.085, 0.07, 0.058],
  shirt2: [0.075, 0.085, 0.1],
  pants: [0.055, 0.055, 0.065],
  pants2: [0.09, 0.075, 0.05],
  hair: [0.03, 0.025, 0.02],
};
// walker A: torn shirt, one bare arm, a lost shoe
const walkerA = (F) => {
  const sk = FIG_COL.zskin,
    C = FIG_COL;
  F.torso({ col: ZK.shirt, hunch: 0.15 });
  F.skirt({ col: ZK.shirt, y0: 1.04, h: 0.1, r0: 0.18, r1: 0.2, jag: 0.09, seed: 1 });
  F.fine(() => F.B([0.075, 0.09, 0.045], [0.09, 1.12, 0.105], 0, sk, 1, 0.15, [8, 6]));
  F.hips({ col: ZK.pants });
  F.belt({ buckle: null });
  F.neck({ col: sk });
  F.head({ col: sk, zombie: true, jaw: 0.02 });
  F.hair({ col: ZK.hair, style: 'tufts', seed: 2 });
  F.wound({ p: [0.1, 1.2, 0.12] });
  F.wound({ p: [-0.06, 1.5, 0.08], s: 0.6 });
  F.arm(1, { col: ZK.shirt, skin: sk, sleeve: 'torn', claw: true, seed: 3 });
  F.arm(-1, { col: ZK.shirt, skin: sk, sleeve: 'none', claw: true, seed: 4 });
  F.leg(1, { col: ZK.pants, skin: sk, pants: 'torn', boot: C.dark, bootH: 0, seed: 5 });
  F.leg(-1, { col: ZK.pants, skin: sk, pants: 'long', boot: null, seed: 6 });
};
// walker B: townsman in a ragged long coat
const walkerB = (F) => {
  const sk = FIG_COL.zskinPale,
    C = FIG_COL;
  F.torso({ col: ZK.coat, hunch: 0.15, w: 0.205 });
  F.fine(() => F.B([0.06, 0.2, 0.03], [0, 1.26, 0.115], 0, ZK.shirt2, 0, 0.08, [8, 8]));
  F.skirt({ col: ZK.coat, y0: 1.02, h: 0.38, r0: 0.19, r1: 0.24, open: 0.9, jag: 0.12, seed: 8 });
  F.hips({ col: ZK.pants2 });
  F.neck({ col: sk });
  F.head({ col: sk, zombie: true, jaw: 0.035 });
  F.hair({ col: ZK.hair, style: 'short' });
  F.collar({ col: ZK.coat, y: 1.45 });
  F.wound({ p: [-0.14, 1.36, 0.08], s: 0.8 });
  F.arm(1, { col: ZK.coat, skin: sk, sleeve: 'long', claw: true, seed: 9 });
  F.arm(-1, { col: ZK.coat, skin: sk, sleeve: 'torn', claw: true, seed: 10 });
  F.leg(1, { col: ZK.pants2, skin: sk, pants: 'long', boot: C.leather, bootH: 0.1, seed: 11 });
  F.leg(-1, { col: ZK.pants2, skin: sk, pants: 'torn', boot: C.leather, bootH: 0.0, seed: 12 });
};
// runner: lean, shirtless, ribs showing, bare feet
const runnerB = (F) => {
  const sk = FIG_COL.zskinPale,
    rib = [0.1, 0.11, 0.08];
  F.torso({ col: sk, skin: 1, w: 0.18, d: 0.115, chest: 0.05, lump: 0.09 });
  F.fine(() => {
    for (let i = 0; i < 4; i++)
      for (const sx of [-1, 1])
        F.T(
          [
            [sx * 0.05, 1.33 - i * 0.055, 0.115],
            [sx * 0.13, 1.3 - i * 0.055, 0.08],
            [sx * 0.17, 1.25 - i * 0.05, 0.0],
          ],
          0.009,
          0,
          rib,
          1,
          { tub: 4, rad: 4, lump: 0 },
        );
  });
  F.hips({ col: ZK.pants2, w: 0.17 });
  F.neck({ col: sk, r: 0.05 });
  F.head({ col: sk, zombie: true, jaw: 0.05 });
  F.hair({ col: ZK.hair, style: 'tufts', seed: 7 });
  F.wound({ p: [-0.08, 1.15, 0.11], s: 1.2 });
  F.wound({ p: [0.12, 1.35, -0.1], s: 0.9 });
  F.arm(1, { col: sk, skin: sk, sleeve: 'none', claw: true, r: 0.9, seed: 13 });
  F.arm(-1, { col: sk, skin: sk, sleeve: 'none', claw: true, r: 0.9, seed: 14 });
  F.leg(1, { col: ZK.pants2, skin: sk, pants: 'shorts', boot: null, r: 0.92, seed: 15 });
  F.leg(-1, { col: ZK.pants2, skin: sk, pants: 'torn', boot: null, r: 0.92, seed: 16 });
};
export const FPIV = [
  [0, 1.05, 0],
  [0, 1.75, 0.15],
  [0.5, 1.6, 0],
  [-0.5, 1.6, 0],
  [0.21, 0.9, 0],
  [-0.21, 0.9, 0],
];
// fatty: bloated body with glowing pustules, torn overalls and straps, tiny head
const fattyB = (F) => {
  const sk = FIG_COL.zskin,
    C = FIG_COL,
    ov = [0.07, 0.08, 0.1],
    { B, T } = F;
  B([0.5, 0.55, 0.45], [0, 1.28, 0.03], 0, sk, 1, 0.15, [22, 16]);
  B([0.42, 0.38, 0.38], [0, 1.02, 0.17], 0, sk, 1, 0.12, [18, 12]);
  F.rag(0.47, 0.5, 0.34, [0, 1.02, 0.04], 0, ov, { jag: 0.12, sz: 0.95, seed: 3, seg: 16 });
  B([0.46, 0.2, 0.4], [0, 0.88, 0.04], 0, ov, 0, 0.2, [14, 9]);
  F.fine(() => {
    for (const sx of [-1, 1])
      T(
        [
          [sx * 0.22, 1.0, 0.5],
          [sx * 0.28, 1.45, 0.42],
          [sx * 0.33, 1.72, 0.1],
          [sx * 0.3, 1.6, -0.35],
          [sx * 0.24, 1.1, -0.42],
        ],
        0.035,
        0,
        C.leather,
        0,
        { tub: 14, rad: 4, lump: 0, sz: 0.4 },
      );
  });
  for (let k = 0; k < 7; k++) {
    const a = k * 1.1,
      y = 1.3 + 0.25 * Math.sin(k * 2.3);
    B([0.055, 0.055, 0.05], [Math.sin(a) * 0.4, y, -0.3 - 0.08 * Math.cos(k)], 0, C.white, 2, 0.1, [7, 5]);
  }
  F.wound({ p: [0.25, 1.15, 0.42], s: 2 });
  F.head({ col: sk, p: [0, 1.86, 0.24], s: 1.45, zombie: true, jaw: 0.03, ears: false });
  for (const sx of [-1, 1]) {
    const part = sx > 0 ? 2 : 3;
    B([0.2, 0.17, 0.19], [sx * 0.48, 1.66, 0], part, sk, 1, 0.15, [12, 9]);
    T(
      [
        [sx * 0.5, 1.64, 0],
        [sx * 0.56, 1.2, 0.02],
      ],
      0.16,
      part,
      sk,
      1,
      { tub: 8, rad: 10 },
    );
    T(
      [
        [sx * 0.56, 1.22, 0.02],
        [sx * 0.57, 0.75, 0.05],
      ],
      0.14,
      part,
      sk,
      1,
      { tub: 8, rad: 10 },
    );
    F.fine(() =>
      T(
        [
          [sx * 0.565, 1.02, 0.03],
          [sx * 0.567, 0.9, 0.04],
        ],
        0.15,
        part,
        [0.3, 0.28, 0.22],
        0,
        { tub: 3, rad: 10, lump: 0.25, cap0: false, cap1: false },
      ),
    );
    B([0.12, 0.13, 0.1], [sx * 0.57, 0.66, 0.06], part, sk, 1, 0.2, [10, 8]);
    F.fine(() => {
      for (let i = -1; i <= 1; i++)
        T(
          [
            [sx * 0.57 + i * 0.05, 0.56, 0.08],
            [sx * 0.57 + i * 0.055, 0.47, 0.12],
            [sx * 0.57 + i * 0.056, 0.44, 0.17],
          ],
          (t) => 0.025 * (1 - 0.5 * t),
          part,
          sk,
          1,
          { tub: 3, rad: 5, lump: 0 },
        );
    });
    const lp = sx > 0 ? 4 : 5;
    T(
      [
        [sx * 0.21, 0.95, 0],
        [sx * 0.22, 0.5, 0.02],
        [sx * 0.21, 0.1, 0],
      ],
      (t) => 0.17 - 0.04 * t,
      lp,
      ov,
      0,
      { tub: 8, rad: 10 },
    );
    B([0.11, 0.065, 0.17], [sx * 0.21, 0.05, 0.06], lp, sx > 0 ? C.dark : sk, sx > 0 ? 0 : 1, 0.1, [8, 6]);
  }
};
// soldiers: shared faction look = red scarf, brass, leather gloves and tall boots
const SK = {
  navy: [0.06, 0.09, 0.18],
  trim: [0.32, 0.22, 0.07],
  pants: [0.13, 0.11, 0.085],
  scarf: [0.42, 0.05, 0.03],
  coat: [0.17, 0.12, 0.065],
  hat: [0.07, 0.05, 0.035],
  roll: [0.2, 0.18, 0.12],
};
const rangerB = (F) => {
  const C = FIG_COL,
    sk = C.skin;
  F.torso({ col: SK.navy, w: 0.19, h: 0.27, d: 0.125 });
  F.skirt({ col: SK.navy, y0: 1.0, h: 0.28, r0: 0.18, r1: 0.23, open: 0.55, jag: 0.015, seed: 2 });
  F.hips({ col: SK.pants });
  F.belt({});
  F.strap({ sx: 1 });
  F.fine(() => {
    F.pouch({ p: [0.12, 0.97, 0.13] });
    F.pouch({ p: [-0.17, 0.97, 0.07] });
  });
  F.neck({ col: sk });
  F.scarf({ col: SK.scarf });
  F.head({ col: sk });
  F.hat('kettle', { col: C.steel, col2: C.brass });
  F.quiver({});
  for (const s of [1, -1]) {
    F.arm(s, { col: SK.navy, skin: sk, glove: C.leather, cuff: SK.trim });
    F.leg(s, { col: SK.pants, skin: sk, boot: C.leather, bootH: 0.27, cuff: SK.trim });
  }
  F.weapon('crossbow');
};
const sniperB = (F) => {
  const C = FIG_COL,
    sk = C.skin;
  F.torso({ col: SK.coat, w: 0.195, h: 0.27, d: 0.13 });
  F.skirt({ col: SK.coat, y0: 1.02, h: 0.5, r0: 0.19, r1: 0.26, open: 0.7, jag: 0.03, seed: 4 });
  F.hips({ col: SK.pants });
  F.belt({});
  F.strap({ sx: -1, col: C.leather });
  F.collar({ col: SK.coat, y: 1.46 });
  F.neck({ col: sk });
  F.scarf({ col: SK.scarf });
  F.head({ col: sk });
  F.hat('brim', { col: SK.hat, col2: SK.scarf });
  F.pack({ roll: SK.roll });
  for (const s of [1, -1]) {
    F.arm(s, { col: SK.coat, skin: sk, glove: C.leather });
    F.leg(s, { col: SK.pants, skin: sk, boot: C.leather, bootH: 0.3 });
  }
  F.weapon('rifle');
};
export const ZGEO = [[walkerA, walkerB], [runnerB], [fattyB]].map((vs) =>
  vs.map((b) => ({ hi: figureGeo(b, { lump: 0.08 }), lo: figureGeo(b, { lod: true, lump: 0.08 }) })),
);
export const rangerGeo = figureGeo(rangerB),
  sniperGeo = figureGeo(sniperB);

export class Crowd {
  constructor(geo, mat, max) {
    this.geo = geo.clone();
    this.anim = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.anim.setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('aAnim', this.anim);
    const im = new THREE.InstancedMesh(this.geo, mat, max);
    this.mesh = im;
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3);
    im.instanceColor.setUsage(THREE.DynamicDrawUsage);
    im.customDepthMaterial = mat.userData.depth;
    im.castShadow = true;
    im.receiveShadow = true;
    im.frustumCulled = false;
    im.count = 0;
    scene.add(im);
    this.max = max;
    this.n = 0;
    this.m = im.instanceMatrix.array;
    this.a = this.anim.array;
    this.c = im.instanceColor.array;
  }
  begin() {
    this.n = 0;
  }
  push(x, y, z, yaw, s, ph, mode, mt, vr, r, g, b) {
    if (this.n >= this.max) return;
    const i = this.n++,
      o = i * 16,
      m = this.m,
      c = Math.cos(yaw) * s,
      sn = Math.sin(yaw) * s;
    m[o] = c;
    m[o + 1] = 0;
    m[o + 2] = -sn;
    m[o + 3] = 0;
    m[o + 4] = 0;
    m[o + 5] = s;
    m[o + 6] = 0;
    m[o + 7] = 0;
    m[o + 8] = sn;
    m[o + 9] = 0;
    m[o + 10] = c;
    m[o + 11] = 0;
    m[o + 12] = x;
    m[o + 13] = y;
    m[o + 14] = z;
    m[o + 15] = 1;
    const a = i * 4;
    this.a[a] = ph;
    this.a[a + 1] = mode;
    this.a[a + 2] = mt;
    this.a[a + 3] = vr;
    const k = i * 3;
    this.c[k] = r;
    this.c[k + 1] = g;
    this.c[k + 2] = b;
  }
  end() {
    const im = this.mesh;
    im.count = this.n;
    im.instanceMatrix.clearUpdateRanges();
    im.instanceMatrix.addUpdateRange(0, this.n * 16);
    im.instanceMatrix.needsUpdate = true;
    this.anim.clearUpdateRanges();
    this.anim.addUpdateRange(0, this.n * 4);
    this.anim.needsUpdate = true;
    im.instanceColor.clearUpdateRanges();
    im.instanceColor.addUpdateRange(0, this.n * 3);
    im.instanceColor.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- boss (port of the showcase model)
const B_STRIDE = 1.3,
  B_L1 = 1.15,
  B_L2 = 1.05,
  B_DUR = { attack: 2.4, roar: 2.8 };
export function makeBoss(ev) {
  const root = new THREE.Group();
  scene.add(root);
  root.visible = false;
  const J = {};
  J.hips = joint(root, [0, 2.28, 0]);
  add(J.hips, blobGeo(lumpy(0.88, 0.58, 0.7, 0.09, 2.2, 9), 96, 72), M.flesh, [0, 0.05, -0.02]);
  add(J.hips, new THREE.TorusGeometry(0.86, 0.05, 12, 96), M.metalL, [0, 0.12, 0], [Math.PI / 2, 0, 0], [1, 0.82, 1]);
  function trophySkull(parent, p) {
    const g = joint(parent, p);
    add(
      g,
      blobGeo(
        (v) => {
          const s = 1 + 0.04 * fbm3(v.x * 4, v.y * 4, v.z * 4, 2);
          let Y = v.y;
          if (Y < -0.3) Y = -0.3 + (Y + 0.3) * 0.4;
          v.set(v.x * 0.8 * s, Y * 0.85 * s, v.z * s);
        },
        40,
        30,
      ),
      M.bone,
      [0, 0, 0],
      [0, 0, 0],
      0.17,
    );
    for (const sx of [-1, 1]) add(g, new THREE.SphereGeometry(0.045, 12, 10), M.dark, [sx * 0.055, 0.02, 0.135]);
    add(g, blobGeo(lumpy(0.6, 0.35, 0.7, 0.05), 24, 18), M.bone, [0, -0.1, 0.04], [0.2, 0, 0], 0.12);
    return g;
  }
  trophySkull(J.hips, [0.82, -0.05, 0.25]).rotation.set(0.1, 0.9, 0.15);
  trophySkull(J.hips, [-0.8, -0.08, 0.3]).rotation.set(0.15, -0.8, -0.2);
  J.spine = joint(J.hips, [0, 0.18, -0.02]);
  const TC = new V3(0, 1.12, 0);
  function torsoDeform(v) {
    const x = v.x,
      y = v.y,
      z = v.z;
    let X = x * 1.18,
      Y = y * 1.3,
      Z = z * 0.88;
    X *= 0.78 + 0.22 * smooth(-1.0, 0.4, y);
    Z *= 0.85 + 0.15 * smooth(-1, 0.4, y);
    if (z < 0) Z -= 0.38 * Math.max(0, y) ** 1.5 * -z;
    if (z > 0) Z += 0.18 * Math.exp(-((y - 0.35) ** 2) * 10) * Math.exp(-((Math.abs(x) - 0.45) ** 2) * 8) * z;
    if (z > 0) Z += 0.24 * Math.exp(-((y + 0.45) ** 2) * 6) * z * (1 - Math.abs(x));
    X *= 1 + 0.18 * smooth(0.2, 0.9, y);
    const s = 1 + 0.07 * fbm3(x * 2.2 + 3, y * 2.2, z * 2.2, 4) + 0.025 * noise3(x * 9, y * 9, z * 9);
    v.set(X * s, Y * s, Z * s);
  }
  add(J.spine, blobGeo(torsoDeform, 160, 120), M.flesh, TC.toArray());
  const tp = (x, y, z, push = 0) => {
    const p = new V3(x, y, z).normalize();
    torsoDeform(p);
    const n = p.clone().normalize();
    return p.add(TC).addScaledVector(n, push);
  };
  for (const s of [-1, 1])
    add(
      J.spine,
      blobGeo(lumpy(0.62, 0.42, 0.52, 0.1, 2.5, s * 4), 56, 40),
      M.flesh,
      [s * 0.6, 2.2, -0.14],
      [0, 0, s * -0.35],
    );
  for (let k = 0; k < 8; k++) {
    const y = 0.88 - k * 0.2,
      p = tp(0, y, -Math.sqrt(Math.max(0.05, 1 - y * y)), -0.04);
    spike(J.spine, p.toArray(), new V3(0, 0.55, -1), 0.95 - k * 0.08, 0.13 - k * 0.008, M.bone, 0.35);
  }
  for (const s of [-1, 1])
    for (let k = 0; k < 4; k++) {
      const y = 0.7 - k * 0.22,
        p = tp(s * 0.42, y, -0.8, -0.03);
      spike(J.spine, p.toArray(), new V3(s * 0.45, 0.5, -1), 0.5 - k * 0.07, 0.085, M.bone, 0.3);
    }
  {
    const r = rng(77);
    for (let k = 0; k < 16; k++) {
      const p = tp((r() - 0.5) * 1.7, r() * 1.5 - 0.5, -0.75 - r() * 0.4, -0.015);
      const s = 0.045 + r() * 0.07;
      add(J.spine, new THREE.SphereGeometry(1, 16, 12), M.pus, p.toArray(), [0, 0, 0], [s, s * 0.8, s]);
    }
  }
  {
    const wc = tp(Math.cos(0.7), -0.02, Math.sin(0.7)),
      wn = wc.clone().sub(TC).normalize();
    add(
      J.spine,
      blobGeo(lumpy(0.42, 0.55, 0.3, 0.2, 3, 5), 40, 30),
      M.mouth,
      wc.clone().addScaledVector(wn, -0.2).toArray(),
      [0, -0.7, 0],
    );
    for (let k = 0; k < 4; k++) {
      const y = 0.28 - k * 0.17,
        ry = Math.sqrt(1 - y * y),
        pts = [];
      for (let i = 0; i <= 6; i++) {
        const ph = 0.15 + (i / 6) * 1.1,
          f = i === 0 || i === 6 ? 0.9 : 1.035;
        const p = tp(Math.cos(ph) * ry, y - Math.sin((i / 6) * Math.PI) * 0.03, Math.sin(ph) * ry);
        pts.push(p.clone().sub(TC).multiplyScalar(f).add(TC).toArray());
      }
      add(
        J.spine,
        tubeGeo(pts, () => 0.045, { tub: 40, rad: 10, lump: 0.08, freq: 8, e: 0.05 }),
        M.bone,
      );
    }
  }
  J.neck = joint(J.spine, [0, 2.22, 0.42]);
  add(
    J.neck,
    tubeGeo(
      [
        [0, -0.3, -0.25],
        [0, -0.05, 0.0],
        [0, 0.18, 0.28],
      ],
      (t) => 0.38 - 0.08 * t,
      { lump: 0.12, freq: 3, rad: 36, tub: 28 },
    ),
    M.flesh,
  );
  J.head = joint(J.neck, [0, 0.2, 0.32]);
  const HC = new V3(0, 0.15, 0.15);
  function skullDeform(v) {
    const x = v.x,
      y = v.y,
      z = v.z;
    let X = x * 0.95,
      Y = y * 0.85,
      Z = z * 1.15;
    if (z > 0) Z += 0.25 * z * smooth(0.2, -0.6, y);
    const brow = Math.exp(-((y - 0.3) ** 2) * 25) * smooth(0.3, 0.9, z);
    Z += 0.2 * brow;
    Y += 0.08 * brow;
    if (y < -0.4) Y = -0.34 + (Y + 0.34) * 0.5;
    X *= 1 + 0.15 * Math.exp(-((y + 0.05) ** 2) * 15) * smooth(0, 0.6, z);
    const s = 1 + 0.05 * fbm3(x * 3, y * 3 + 5, z * 3, 3) + 0.015 * noise3(x * 12, y * 12, z * 12);
    v.set(X * s * 0.5, Y * s * 0.5, Z * s * 0.5);
  }
  add(J.head, blobGeo(skullDeform, 112, 84), M.flesh, HC.toArray());
  const sp = (x, y, z, push = 0) => {
    const p = new V3(x, y, z).normalize();
    skullDeform(p);
    const n = p.clone().normalize();
    return p.add(HC).addScaledVector(n, push);
  };
  for (const s of [-1, 1]) {
    add(J.head, new THREE.SphereGeometry(0.085, 16, 12), M.dark, sp(s * 0.36, 0.2, 0.9, -0.05).toArray());
    add(
      J.head,
      new THREE.SphereGeometry(0.05, 16, 12),
      M.eye,
      sp(s * 0.36, 0.2, 0.9, -0.035).toArray(),
      [0, 0, 0],
      [1, 0.7, 1],
      false,
    );
    add(
      J.head,
      tubeGeo(
        [
          [0, 0, 0],
          [s * 0.35, 0.15, -0.1],
          [s * 0.7, 0.15, -0.45],
          [s * 0.85, 0.45, -0.85],
          [s * 0.78, 0.88, -1.02],
        ],
        (t) => 0.15 * (1 - t) ** 0.9 + 0.01,
        { tub: 80, rad: 24, ridge: 0.07, rf: 13, lump: 0.03, cap1: false, e: 0.06 },
      ),
      M.horn,
      [s * 0.25, 0.36, -0.02],
    );
  }
  const eyeLight = new THREE.PointLight(0xff6a20, 2.5, 3.5, 2);
  eyeLight.position.set(0, 0.25, 0.75);
  J.head.add(eyeLight);
  add(J.head, blobGeo(lumpy(0.3, 0.13, 0.42, 0.1, 4), 40, 30), M.mouth, [0, -0.1, 0.36]);
  for (let i = 0; i < 11; i++) {
    const a = -1.3 + (i / 10) * 2.6,
      fang = Math.abs(Math.abs(a) - 0.55) < 0.15;
    cone(
      J.head,
      [0.3 * Math.sin(a), -0.03, 0.3 + 0.46 * Math.cos(a)],
      fang ? 0.24 : 0.1,
      fang ? 0.04 : 0.026,
      M.bone,
      true,
      8,
    );
  }
  {
    const cr = joint(J.head, [0, 0.47, 0.04]);
    cr.rotation.x = -0.12;
    add(cr, new THREE.TorusGeometry(0.31, 0.045, 12, 72), M.metalL, [0, 0, 0], [Math.PI / 2, 0, 0], [1, 1.15, 1]);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + Math.PI / 2,
        x = 0.31 * Math.cos(a),
        z = 0.31 * 1.15 * Math.sin(a),
        front = Math.max(0, Math.sin(a));
      const m = cone(cr, [x, 0.0, z], (i % 2 ? 0.16 : 0.3) * (0.8 + 0.5 * front), 0.055, M.metalL, false, 5);
      m.rotation.set(0.25 * Math.sin(a), 0, -0.25 * Math.cos(a));
    }
    add(cr, new THREE.OctahedronGeometry(0.055), M.gem, [0, 0.06, 0.37], [0, 0, 0], [1, 1.3, 0.6], false);
  }
  J.jaw = joint(J.head, [0, -0.02, 0.1]);
  add(
    J.jaw,
    blobGeo(
      (v) => {
        const x = v.x,
          y = v.y,
          z = v.z,
          s = 1 + 0.07 * fbm3(x * 3 + 2, y * 3, z * 3, 3);
        v.set(x * 0.4 * (1 - 0.35 * smooth(0, 1, z)) * s, y * 0.13 * s, z * 0.5 * s);
      },
      80,
      56,
    ),
    M.flesh,
    [0, -0.13, 0.3],
  );
  add(J.jaw, blobGeo(lumpy(0.26, 0.05, 0.36, 0.1, 4), 28, 20), M.mouth, [0, -0.06, 0.32]);
  for (let i = 0; i < 10; i++) {
    const a = -1.25 + (i / 9) * 2.5,
      fang = Math.abs(Math.abs(a) - 0.8) < 0.15;
    cone(
      J.jaw,
      [0.28 * Math.sin(a), -0.05, 0.3 + 0.44 * Math.cos(a)],
      fang ? 0.2 : 0.09,
      fang ? 0.04 : 0.025,
      M.bone,
      false,
      8,
    );
  }
  const chains = [];
  function buildArm(s) {
    const sh = joint(J.spine, [s * 1.02, 1.92, 0.0]);
    add(sh, blobGeo(lumpy(0.5, 0.46, 0.52, 0.1, 2.6, s * 2), 56, 40), M.flesh, [s * 0.1, 0.02, 0]);
    add(
      sh,
      tubeGeo(
        [
          [0, 0.05, 0],
          [s * 0.04, -0.45, 0.04],
          [0, -1.0, 0],
          [0, -1.55, 0],
        ],
        (t) => 0.23 + 0.16 * (1 - t) ** 1.6 + 0.07 * Math.exp(-(((t - 0.42) / 0.16) ** 2)),
        { lump: 0.12, freq: 2.5, seed: s * 3, tub: 64, rad: 36 },
      ),
      M.flesh,
    );
    for (let k = 0; k < 3; k++)
      spike(
        sh,
        [s * (0.28 + 0.06 * k), 0.32 - 0.12 * k, -0.12 + 0.16 * k],
        new V3(s * 0.8, 1, -0.2),
        0.6 - 0.12 * k,
        0.11,
        M.bone,
        0.3,
      );
    const el = joint(sh, [0, -1.55, 0]);
    add(el, blobGeo(lumpy(0.27, 0.27, 0.27, 0.1), 32, 24), M.flesh, [0, 0, -0.04]);
    add(
      el,
      tubeGeo(
        [
          [0, 0, 0],
          [0, -0.5, 0.04],
          [0, -1.05, 0.04],
          [0, -1.42, 0.02],
        ],
        (t) => 0.2 + 0.13 * Math.sin(Math.PI * Math.min(1, t * 1.15)) * (1 - t * 0.3),
        { lump: 0.11, freq: 2.8, seed: s * 5 + 2, tub: 64, rad: 36 },
      ),
      M.flesh,
    );
    spike(el, [0, -0.05, -0.18], new V3(0, -0.35, -1), 0.55, 0.1, M.bone, 0.2);
    add(el, new THREE.TorusGeometry(0.27, 0.055, 14, 56), M.metalL, [0, -1.18, 0.03], [Math.PI / 2, 0, 0]);
    const ch = joint(el, [0, -1.2, 0.3]);
    ch.userData.ph = s * 1.7;
    for (let i = 0; i < 6; i++)
      add(
        ch,
        new THREE.TorusGeometry(0.075, 0.02, 8, 20),
        M.metalL,
        [0, -0.11 * i, 0],
        [0, i % 2 ? Math.PI / 2 : 0, Math.PI / 2],
        [1, 1.35, 1],
      );
    chains.push(ch);
    const wr = joint(el, [0, -1.42, 0.02]);
    const hand = joint(wr);
    hand.rotation.y = s * 1.2;
    add(hand, blobGeo(lumpy(0.3, 0.3, 0.17, 0.1, 3), 40, 30), M.flesh, [0, -0.24, 0.02]);
    const fingers = [];
    [-0.17, -0.06, 0.05, 0.16].forEach((x, i) => {
      const f = joint(hand, [x, -0.46, 0.02]);
      f.rotation.z = x * 0.7;
      add(
        f,
        tubeGeo(
          [
            [0, 0.05, 0],
            [0, -0.18, 0.04],
            [0, -0.34, 0.1],
          ],
          (t) => 0.075 - 0.02 * t,
          { tub: 20, rad: 14, lump: 0.08, freq: 6, seed: i, cap1: false },
        ),
        M.flesh,
      );
      add(
        f,
        tubeGeo(
          [
            [0, -0.32, 0.09],
            [0, -0.48, 0.17],
            [0, -0.57, 0.33],
          ],
          (t) => 0.062 * (1 - t) ** 0.9 + 0.002,
          { tub: 24, rad: 12, lump: 0.02, cap1: false },
        ),
        M.horn,
      );
      fingers.push(f);
    });
    const th = joint(hand, [0, -0.25, 0.16]);
    th.rotation.set(0.6, 0, 0);
    add(
      th,
      tubeGeo(
        [
          [0, 0, 0],
          [0, -0.15, 0.08],
          [0, -0.26, 0.18],
        ],
        (t) => 0.08 - 0.02 * t,
        { tub: 16, rad: 14, lump: 0.08, cap1: false },
      ),
      M.flesh,
    );
    add(
      th,
      tubeGeo(
        [
          [0, -0.25, 0.17],
          [0, -0.33, 0.27],
          [0, -0.33, 0.4],
        ],
        (t) => 0.06 * (1 - t) + 0.002,
        { tub: 16, rad: 10, lump: 0.02, cap1: false },
      ),
      M.horn,
    );
    return { sh, el, wr, fingers, thumb: th };
  }
  const armL = buildArm(1),
    armR = buildArm(-1);
  function buildLeg(s) {
    const th = joint(J.hips, [s * 0.55, -0.08, 0], 'ZYX');
    add(
      th,
      tubeGeo(
        [
          [0, 0.1, 0],
          [s * 0.03, -0.4, 0.05],
          [0, -0.85, 0.02],
          [0, -1.15, 0],
        ],
        (t) => 0.27 + 0.17 * (1 - t) ** 1.3 + 0.05 * Math.exp(-(((t - 0.3) / 0.2) ** 2)),
        { lump: 0.1, freq: 2.3, seed: s * 7 + 1, tub: 56, rad: 36 },
      ),
      M.flesh,
    );
    const kn = joint(th, [0, -B_L1, 0]);
    add(kn, blobGeo(lumpy(0.26, 0.26, 0.26, 0.12), 32, 24), M.flesh, [0, 0, 0.04]);
    spike(kn, [0, 0.02, 0.2], new V3(0, 0.4, 1), 0.38, 0.09, M.bone, 0.2);
    add(
      kn,
      tubeGeo(
        [
          [0, 0, 0],
          [0, -0.35, -0.06],
          [0, -0.75, -0.02],
          [0, -B_L2, 0],
        ],
        (t) => 0.17 + 0.13 * Math.exp(-(((t - 0.3) / 0.25) ** 2)) + 0.06 * (1 - t),
        { lump: 0.1, freq: 2.6, seed: s * 9, tub: 56, rad: 32 },
      ),
      M.flesh,
    );
    const an = joint(kn, [0, -B_L2, 0]);
    add(
      an,
      blobGeo(
        (v) => {
          let Y = v.y;
          if (Y < -0.5) Y = -0.5 + (Y + 0.5) * 0.3;
          const k = 1 + 0.08 * fbm3(v.x * 3, v.y * 3, v.z * 3 + s, 3);
          v.set(v.x * 0.3 * k, Y * 0.17 * k, v.z * 0.48 * k);
        },
        48,
        36,
      ),
      M.flesh,
      [0, -0.16, 0.2],
    );
    for (let i = -1; i <= 1; i++)
      add(
        an,
        tubeGeo(
          [
            [0.12 * i, -0.2, 0.52],
            [0.15 * i, -0.22, 0.68],
            [0.17 * i, -0.29, 0.82],
          ],
          (t) => 0.07 * (1 - t) + 0.002,
          { tub: 16, rad: 10, lump: 0.02, cap1: false },
        ),
        M.horn,
      );
    spike(an, [0, -0.1, -0.2], new V3(0, 0.25, -1), 0.3, 0.07, M.horn, 0.15);
    return { th, kn, an };
  }
  const legL = buildLeg(1),
    legR = buildLeg(-1);

  // ---- poses
  function kf(t, keys) {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++)
      if (t <= keys[i][0]) {
        const [t0, v0] = keys[i - 1],
          [t1, v1, ease] = keys[i];
        let u = (t - t0) / (t1 - t0);
        u = ease === 'in' ? u * u * u : u * u * (3 - 2 * u);
        return v0 + (v1 - v0) * u;
      }
    return keys[keys.length - 1][1];
  }
  const BASE = {
    hipsY: 2.28,
    hipsX: 0,
    hipsRx: 0,
    hipsRy: 0,
    hipsRz: 0,
    spineX: 0.42,
    spineY: 0,
    spineZ: 0,
    neckX: -0.3,
    neckY: 0,
    headX: -0.12,
    headY: 0,
    headZ: 0,
    jaw: 0.1,
    shLX: -0.54,
    shLY: 0,
    shLZ: 0.28,
    elLX: -0.4,
    wrLX: -0.15,
    shRX: -0.54,
    shRY: 0,
    shRZ: -0.28,
    elRX: -0.4,
    wrRX: -0.15,
    gripL: 0.35,
    gripR: 0.35,
    fLx: 0.64,
    fLy: 0.29,
    fLz: 0.18,
    fRx: -0.64,
    fRy: 0.29,
    fRz: -0.14,
    rage: 0,
  };
  const T = () => GU.uTime.value;
  function poseIdle(t) {
    const P = { ...BASE },
      b = Math.sin(t * 1.6);
    P.hipsY += 0.03 * b;
    P.spineX += 0.035 * b;
    P.jaw += 0.05 * Math.sin(t * 1.6 + 0.6);
    P.headX += 0.05 * Math.sin(t * 0.7);
    P.headY = 0.38 * Math.sin(t * 0.37) * smooth(-0.2, 0.6, Math.sin(t * 0.21));
    P.neckY = P.headY * 0.4;
    P.shLX += 0.05 * Math.sin(t * 1.6 + 0.5);
    P.shRX += 0.05 * Math.sin(t * 1.6 + 1.1);
    P.elLX += 0.06 * b;
    P.elRX += 0.06 * Math.sin(t * 1.6 + 0.7);
    P.rage = 0.08 + 0.08 * Math.max(0, Math.sin(t * 0.9));
    return P;
  }
  function poseWalk(ph) {
    const P = { ...BASE },
      c = Math.cos(TAU * ph),
      s = Math.sin(TAU * ph);
    P.hipsY = 2.2 + 0.1 * (0.5 - 0.5 * Math.cos(2 * TAU * (ph - 0.05)));
    P.hipsX = 0.09 * s;
    P.hipsRz = -0.05 * s;
    P.hipsRy = -0.1 * c;
    P.spineX = 0.5 + 0.03 * Math.cos(2 * TAU * ph);
    P.spineY = 0.2 * c;
    P.spineZ = 0.035 * s;
    P.neckX = -0.35;
    P.headX = -0.15 + 0.05 * Math.cos(2 * TAU * ph);
    P.headY = -0.1 * c;
    P.neckY = -0.04 * c;
    P.shLX = -0.54 + 0.4 * c;
    P.shRX = -0.54 - 0.4 * c;
    P.elLX = -0.45 - 0.35 * Math.max(0, -c);
    P.elRX = -0.45 - 0.35 * Math.max(0, c);
    P.jaw = 0.14 + 0.06 * Math.sin(2 * TAU * ph);
    P.gripL = P.gripR = 0.5;
    P.rage = 0.15;
    for (const [side, off] of [
      ['L', 0],
      ['R', 0.5],
    ]) {
      const p = (ph + off) % 1;
      let z, y;
      if (p < 0.5) {
        const u = p / 0.5;
        z = B_STRIDE / 2 - B_STRIDE * u;
        y = 0.29;
      } else {
        const u = (p - 0.5) / 0.5,
          e = (1 - Math.cos(Math.PI * u)) / 2;
        z = -B_STRIDE / 2 + B_STRIDE * e;
        y = 0.29 + 0.38 * Math.sin(Math.PI * u);
      }
      P['f' + side + 'z'] = z + 0.05;
      P['f' + side + 'y'] = y;
      P['f' + side + 'x'] = side === 'L' ? 0.62 : -0.62;
    }
    return P;
  }
  function poseAttack(t) {
    const P = { ...BASE };
    P.spineX = kf(t, [
      [0, 0.42],
      [0.85, -0.12],
      [1.1, 1.0, 'in'],
      [1.6, 0.92],
      [2.4, 0.42],
    ]);
    P.hipsY = kf(t, [
      [0, 2.28],
      [0.85, 2.36],
      [1.1, 1.92, 'in'],
      [1.6, 1.97],
      [2.4, 2.28],
    ]);
    P.shLX = P.shRX = kf(t, [
      [0, -0.54],
      [0.85, -2.75],
      [1.1, -1.7, 'in'],
      [1.6, -1.6],
      [2.4, -0.54],
    ]);
    P.shLZ = kf(t, [
      [0, 0.28],
      [0.85, 0.45],
      [1.1, 0.2],
      [2.4, 0.28],
    ]);
    P.shRZ = -P.shLZ;
    P.elLX = P.elRX = kf(t, [
      [0, -0.4],
      [0.85, -1.1],
      [1.1, -0.15, 'in'],
      [1.6, -0.25],
      [2.4, -0.4],
    ]);
    P.wrLX = P.wrRX = kf(t, [
      [0, -0.15],
      [0.85, 0.5],
      [1.1, -0.4],
      [2.4, -0.15],
    ]);
    P.neckX = kf(t, [
      [0, -0.3],
      [0.85, -0.45],
      [1.1, -0.75],
      [1.6, -0.7],
      [2.4, -0.3],
    ]);
    P.headX = kf(t, [
      [0, -0.12],
      [0.85, -0.45],
      [1.1, -0.3],
      [1.6, -0.25],
      [2.4, -0.12],
    ]);
    P.jaw = kf(t, [
      [0, 0.1],
      [0.6, 0.7],
      [1.1, 0.75],
      [1.6, 0.3],
      [2.4, 0.1],
    ]);
    P.gripL = P.gripR = kf(t, [
      [0, 0.35],
      [0.85, 0.0],
      [1.1, 1.0],
      [2.4, 0.35],
    ]);
    P.rage = kf(t, [
      [0, 0.1],
      [0.85, 1],
      [1.3, 1],
      [2.4, 0.1],
    ]);
    P.fLx = 0.75;
    P.fLz = 0.62;
    P.fRx = -0.75;
    P.fRz = -0.45;
    return P;
  }
  function poseRoar(t) {
    const P = { ...BASE },
      j = t > 0.55 && t < 2.2 ? 1 : 0;
    P.spineX =
      kf(t, [
        [0, 0.42],
        [0.55, 0.0],
        [2.2, 0.02],
        [2.8, 0.42],
      ]) +
      0.02 * Math.sin(t * 33) * j;
    P.hipsY = kf(t, [
      [0, 2.28],
      [0.55, 2.4],
      [2.2, 2.37],
      [2.8, 2.28],
    ]);
    P.neckX = kf(t, [
      [0, -0.3],
      [0.55, -0.25],
      [2.2, -0.2],
      [2.8, -0.3],
    ]);
    P.headX =
      kf(t, [
        [0, -0.12],
        [0.55, -0.55],
        [1.1, -0.35],
        [2.2, -0.3],
        [2.8, -0.12],
      ]) +
      0.035 * Math.sin(t * 41) * j;
    P.headZ = 0.04 * Math.sin(t * 29) * j;
    P.shLX = P.shRX = kf(t, [
      [0, -0.54],
      [0.55, -0.35],
      [2.2, -0.3],
      [2.8, -0.54],
    ]);
    P.shLZ = kf(t, [
      [0, 0.28],
      [0.55, 1.25],
      [2.2, 1.3],
      [2.8, 0.28],
    ]);
    P.shRZ = -P.shLZ;
    P.elLX = P.elRX = kf(t, [
      [0, -0.4],
      [0.55, -1.4],
      [2.2, -1.45],
      [2.8, -0.4],
    ]);
    P.wrLX = P.wrRX = kf(t, [
      [0, -0.15],
      [0.55, 0.3],
      [2.8, -0.15],
    ]);
    P.jaw = kf(t, [
      [0, 0.1],
      [0.5, 0.9],
      [2.2, 0.85],
      [2.8, 0.1],
    ]);
    P.gripL = P.gripR = kf(t, [
      [0, 0.35],
      [0.55, 0.0],
      [2.2, 0.1],
      [2.8, 0.35],
    ]);
    P.rage = kf(t, [
      [0, 0.1],
      [0.55, 1.6],
      [2.2, 1.6],
      [2.8, 0.1],
    ]);
    P.fLz = 0.35;
    P.fRz = -0.3;
    P.fLx = 0.72;
    P.fRx = -0.72;
    return P;
  }
  const _t = new V3(),
    _q1 = new THREE.Quaternion(),
    _q2 = new THREE.Quaternion(),
    _e = new THREE.Euler();
  function legIK(leg, P, side) {
    _t.set(P['f' + side + 'x'], P['f' + side + 'y'], P['f' + side + 'z']);
    root.localToWorld(_t);
    J.hips.worldToLocal(_t);
    _t.sub(leg.th.position);
    const dx = _t.x,
      dy = _t.y,
      dz = _t.z,
      rz = Math.atan2(dx, -dy),
      h = Math.hypot(dx, dy);
    const d = Math.min(Math.hypot(h, dz), B_L1 + B_L2 - 0.002),
      t0 = Math.atan2(-dz, h);
    const a = Math.acos(clamp((B_L1 * B_L1 + d * d - B_L2 * B_L2) / (2 * B_L1 * d), -1, 1));
    const b = Math.acos(clamp((B_L1 * B_L1 + B_L2 * B_L2 - d * d) / (2 * B_L1 * B_L2), -1, 1));
    leg.th.rotation.set(t0 - a, 0, rz);
    leg.kn.rotation.set(Math.PI - b, 0, 0);
    leg.an.rotation.set(-(P.hipsRx + t0 - a + Math.PI - b), 0, -rz * 0.8);
  }
  function applyPose(P) {
    J.hips.position.set(P.hipsX, P.hipsY, 0);
    J.hips.rotation.set(P.hipsRx, P.hipsRy, P.hipsRz);
    J.spine.rotation.set(P.spineX, P.spineY, P.spineZ);
    J.neck.rotation.set(P.neckX, P.neckY, 0);
    J.head.rotation.set(P.headX, P.headY, P.headZ);
    J.jaw.rotation.x = P.jaw;
    for (const [A, k] of [
      [armL, 'L'],
      [armR, 'R'],
    ]) {
      A.sh.rotation.set(P['sh' + k + 'X'], P['sh' + k + 'Y'], P['sh' + k + 'Z']);
      A.el.rotation.x = P['el' + k + 'X'];
      A.wr.rotation.x = P['wr' + k + 'X'];
      const g = P['grip' + k];
      A.fingers.forEach((f, i) => {
        f.rotation.x = -g * (1.0 + 0.12 * i);
      });
      A.thumb.rotation.x = 0.6 - g * 0.7;
    }
    root.updateMatrixWorld(true);
    legIK(legL, P, 'L');
    legIK(legR, P, 'R');
    GU.uRage.value = P.rage + api.hurt;
    M.pus.emissiveIntensity = 0.7 + 1.8 * P.rage + 0.3 * Math.sin(T() * 3);
    eyeLight.intensity = 2.5 + 6 * P.rage;
    M.eye.color.setRGB(7 + 6 * P.rage, 2.4 + 2 * P.rage, 0.4);
  }
  const st = { cur: { name: 'idle', t: 0, fired: {} }, prev: null, w: 1, fade: 0.35, phase: 0 };
  function play(name) {
    if (st.cur.name === name && (name === 'idle' || name === 'walk')) return;
    st.prev = st.cur;
    st.cur = { name, t: 0, fired: {} };
    st.w = 0;
    st.fade = name === 'attack' ? 0.25 : 0.4;
  }
  function evalPose(s) {
    return s.name === 'walk'
      ? poseWalk(st.phase % 1)
      : s.name === 'attack'
        ? poseAttack(s.t)
        : s.name === 'roar'
          ? poseRoar(s.t)
          : poseIdle(T());
  }
  function mixPose(A, B, w) {
    const o = {};
    for (const k in B) o[k] = lerp(A[k], B[k], w);
    return o;
  }
  const _w1 = new V3(),
    _w2 = new V3(),
    _fwd = new V3();
  function update(dt, moved) {
    const cur = st.cur;
    cur.t += dt;
    if (st.prev) st.prev.t += dt;
    st.w = Math.min(1, st.w + dt / st.fade);
    const we = st.w * st.w * (3 - 2 * st.w);
    const walkW = (cur.name === 'walk' ? we : 0) + (st.prev && st.prev.name === 'walk' ? 1 - we : 0);
    const prevPhase = st.phase;
    if (walkW > 0) st.phase += moved / (2 * B_STRIDE);
    const P = st.prev && st.w < 1 ? mixPose(evalPose(st.prev), evalPose(cur), we) : evalPose(cur);
    if (st.w >= 1) st.prev = null;
    applyPose(P);
    for (const ch of chains) {
      ch.parent.getWorldQuaternion(_q1);
      _e.set(Math.sin(T() * 1.3 + ch.userData.ph) * 0.12, root.rotation.y, Math.cos(T() * 1.1 + ch.userData.ph) * 0.1);
      _q2.setFromEuler(_e);
      ch.quaternion.copy(_q1.invert().multiply(_q2));
    }
    if (walkW > 0.6 && Math.floor(st.phase * 2) > Math.floor(prevPhase * 2)) {
      const left = Math.floor(st.phase * 2) % 2 === 0;
      (left ? legL : legR).an.getWorldPosition(_w1);
      _w1.y = 0;
      ev.step(_w1);
    }
    if (cur.name === 'attack' && cur.t >= 1.1 && !cur.fired.hit) {
      cur.fired.hit = true;
      armL.wr.getWorldPosition(_w1);
      armR.wr.getWorldPosition(_w2);
      _w1.add(_w2).multiplyScalar(0.5);
      root.getWorldDirection(_fwd);
      _w1.addScaledVector(_fwd, 0.4);
      _w1.y = 0;
      ev.impact(_w1.clone());
    }
    if (cur.name === 'roar') {
      if (cur.t >= 0.45 && !cur.fired.roar) {
        cur.fired.roar = true;
        ev.roar();
      }
      if (cur.t > 0.5 && cur.t < 2.2) {
        J.jaw.getWorldPosition(_w1);
        J.head.getWorldDirection(_fwd);
        _w1.addScaledVector(_fwd, 0.75);
        _w1.y -= 0.1;
        ev.breath(_w1, _fwd);
      }
    }
  }
  const api = { root, J, play, update, st, hurt: 0, done: (n) => st.cur.name === n && st.cur.t >= B_DUR[n] };
  update(0, 0);
  return api;
}
