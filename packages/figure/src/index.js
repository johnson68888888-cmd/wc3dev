// parametric humanoid builder for GPU-animated crowds.
//
// Output: one merged, indexed BufferGeometry with attributes position, normal, color (vertex colour),
// aPart (rig part id) and aSkin (0 cloth/gear, 1 skin, 2 glowing eyes). A vertex shader poses it per instance by part.
// Rig parts: 0 torso+hips, 1 head, 2 left arm (+x), 3 right arm (-x), 4 left leg (+x), 5 right leg (-x),
// 6 weapon (follows the right arm). Figures face +z, feet at y=0, about 1.75 tall. FIG_PIV = rotation pivots.
//
//   const geo = figureGeo(F => { F.torso({ col }); F.head({ col: skin }); F.arm(1, { sleeve: 'long', col }); ... }, { lod });
//
// Weapons are modelled in the rest pose: hanging down along the right arm with the muzzle at -y, so that rotating the
// arm forward by ~1.5 rad aims them along +z. In rest pose +z of the weapon becomes "up" when aiming.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fbm3, lerp, noise3, rng, smooth, TAU } from '@wc3dev/core';
import { beamGeo, blobGeo, lumpy, ragGeo, roughBox, tag, tagBy, tubeGeo, xf } from '@wc3dev/procgeo';
export const FIG_PIV = [
  [0, 1.0, 0],
  [0, 1.5, 0.03],
  [0.21, 1.42, 0],
  [-0.21, 1.42, 0],
  [0.1, 0.95, 0],
  [-0.1, 0.95, 0],
];
export const FIG_COL = {
  skin: [0.35, 0.24, 0.17],
  zskin: [0.15, 0.18, 0.125],
  zskinPale: [0.2, 0.21, 0.17],
  dark: [0.02, 0.018, 0.016],
  blood: [0.16, 0.012, 0.01],
  bone: [0.42, 0.38, 0.3],
  leather: [0.12, 0.07, 0.035],
  steel: [0.15, 0.15, 0.17],
  brass: [0.4, 0.28, 0.08],
  wood: [0.16, 0.09, 0.04],
  white: [1, 1, 1],
};
export function figureGeo(build, opt = {}) {
  const L = [],
    lo = !!opt.lod,
    C = FIG_COL,
    lump = opt.lump ?? 0.04;
  // primitives -------------------------------------------------------------------------------------------------
  const T = (pts, r, part, col, skin = 0, o = {}) =>
    L.push(
      tag(
        tubeGeo(pts, typeof r === 'function' ? r : () => r, {
          tub: lo ? Math.min(3, o.tub ?? 6) : (o.tub ?? 6),
          rad: lo ? 5 : (o.rad ?? 8),
          lump: o.lump ?? lump,
          freq: o.freq ?? 6,
          sx: o.sx ?? 1,
          sz: o.sz ?? 1,
          cap0: o.cap0 ?? true,
          cap1: o.cap1 ?? true,
          seed: o.seed ?? 0,
        }),
        part,
        col,
        skin,
      ),
    );
  const TC = (pts, r, part, paint, o = {}) =>
    L.push(
      tagBy(
        tubeGeo(pts, r, {
          tub: lo ? 5 : (o.tub ?? 12),
          rad: lo ? 5 : (o.rad ?? 9),
          lump: o.lump ?? lump,
          freq: 6,
          seed: o.seed ?? 0,
          e: o.e ?? 0.035,
          cap1: o.cap1 ?? true,
        }),
        part,
        paint,
      ),
    );
  const B = (sc, p, part, col, skin = 0, amt = 0.1, res = [12, 9]) => {
    if (lo && skin === 2) return;
    L.push(
      tag(
        xf(
          blobGeo(
            lumpy(...sc, amt, 4, p[0] * 7 + p[1]),
            lo ? Math.min(res[0], 7) : res[0],
            lo ? Math.min(res[1], 5) : res[1],
          ),
          p,
        ),
        part,
        col,
        skin,
      ),
    );
  };
  const D = (fn, p, part, col, skin = 0, res = [16, 12], r = [0, 0, 0]) =>
    L.push(tag(xf(blobGeo(fn, lo ? 8 : res[0], lo ? 6 : res[1]), p, r), part, col, skin));
  const box = (w, h, d, p, part, col, r = [0, 0, 0]) =>
    L.push(tag(xf(roughBox(w, h, d, 0.006, lo ? 1 : 2), p, r), part, col, 0));
  const beam = (a, b, w, h, part, col) => L.push(tag(beamGeo(a, b, w, h, 0), part, col, 0));
  const rag = (r0, r1, h, p, part, col, o = {}) =>
    L.push(
      tag(
        xf(
          ragGeo(r0, r1, h, { ...o, seg: lo ? 7 : (o.seg ?? 14), rows: lo ? 1 : (o.rows ?? 3) }),
          p,
          o.rot ?? [0, 0, 0],
        ),
        part,
        col,
        0,
      ),
    );
  const fine = (fn) => {
    if (!lo) fn();
  }; // details skipped in the low LOD
  const S = (sx) => (sx > 0 ? 2 : 3),
    LG = (sx) => (sx > 0 ? 4 : 5);
  // joints of the standard skeleton
  const J = {
    sh: (sx) => [sx * 0.21, 1.45, 0],
    el: (sx) => [sx * 0.23, 1.16, 0.01],
    wr: (sx) => [sx * 0.235, 0.86, 0.03],
    hand: (sx) => [sx * 0.235, 0.79, 0.035],
    hip: (sx) => [sx * 0.1, 0.98, 0],
    kn: (sx) => [sx * 0.1, 0.53, 0.03],
    an: (sx) => [sx * 0.1, 0.11, 0],
  };
  const F = {
    lo,
    C,
    J,
    T,
    TC,
    B,
    D,
    box,
    beam,
    rag,
    fine,
    L,
    // ---- body
    // torso from waist (~0.95) to shoulders (~1.5). w/d/h half extents; hunch tips the top forward; belly pushes the front.
    torso({
      col,
      skin = 0,
      y = 1.22,
      w = 0.2,
      h = 0.28,
      d = 0.13,
      hunch = 0,
      belly = 0,
      chest = 0.12,
      lump = 0.05,
    } = {}) {
      D(
        (v) => {
          const yy = v.y;
          let X = v.x,
            Y = v.y,
            Z = v.z;
          const sh = smooth(-0.3, 0.6, yy);
          X *= 0.74 + 0.34 * sh - 0.22 * smooth(0.7, 1, yy);
          Z *= 0.86 + 0.14 * sh;
          if (Z > 0) Z += chest * Math.exp(-((yy - 0.35) ** 2) * 8) * Z + belly * Math.exp(-((yy + 0.45) ** 2) * 4) * Z;
          if (Z < 0) Z -= 0.12 * Math.exp(-((yy - 0.4) ** 2) * 6) * Z;
          const s = 1 + lump * fbm3(v.x * 3 + 1, v.y * 3, v.z * 3, 2);
          X *= w * s;
          Y *= h * s;
          Z *= d * s;
          Z += hunch * Math.max(0, yy) ** 1.5 * 0.18;
          Y -= hunch * Math.max(0, yy) ** 2 * 0.05;
          v.set(X, Y, Z);
        },
        [0, y, 0],
        0,
        col,
        skin,
        [18, 14],
      );
    },
    hips({ col, y = 0.95, w = 0.18, h = 0.12, d = 0.125 } = {}) {
      B([w, h, d], [0, y, 0], 0, col, 0, 0.08, [12, 8]);
    },
    neck({ col, skin = 1, r = 0.055, top = [0, 1.57, 0.03] } = {}) {
      T([[0, 1.42, 0], top], r, 0, col, skin, { tub: 3 });
    },
    // head centred at p; zombie:true adds sunken sockets, glowing eyes and a hanging jaw
    head({ col, p = [0, 1.63, 0.04], s = 1.08, zombie = false, nose = true, ears = true, jaw = 0, eyes = null } = {}) {
      const r = 0.1 * s;
      D(
        (v) => {
          let X = v.x * 0.92,
            Y = v.y * 1.12,
            Z = v.z;
          const low = smooth(-0.15, -0.95, v.y);
          X *= 1 - 0.3 * low;
          if (Z > 0) Z *= 1 - 0.1 * low;
          if (Z < 0) Z *= 1.08;
          if (zombie) X *= 1 - 0.12 * Math.exp(-((v.y + 0.2) ** 2) * 10) * smooth(0.2, 0.8, v.z);
          Z += 0.12 * Math.exp(-((v.y - 0.3) ** 2) * 20) * smooth(0.4, 0.9, v.z);
          const k = 1 + 0.04 * fbm3(v.x * 3, v.y * 3 + 9, v.z * 3, 2);
          v.set(X * r * k, Y * r * k, Z * r * 1.02 * k);
        },
        p,
        1,
        col,
        1,
        [14, 11],
      );
      const f = (x, y, z) => [p[0] + x * s, p[1] + y * s, p[2] + z * s];
      if (nose) fine(() => B([0.017 * s, 0.026 * s, 0.02 * s], f(0, -0.01, 0.098), 1, col, 1, 0.05, [6, 5]));
      if (ears)
        fine(() => {
          for (const sx of [-1, 1])
            B([0.015 * s, 0.035 * s, 0.025 * s], f(sx * 0.09, 0.0, -0.005), 1, col, 1, 0.1, [6, 5]);
        });
      if (zombie) {
        for (const sx of [-1, 1]) {
          B([0.03 * s, 0.024 * s, 0.02 * s], f(sx * 0.038, 0.028, 0.088), 1, C.dark, 0, 0.1, [7, 5]);
          B([0.012 * s, 0.012 * s, 0.012 * s], f(sx * 0.038, 0.028, 0.098), 1, C.white, 2, 0, [6, 5]);
        }
        B([0.045 * s, 0.03 * s + jaw * 0.3, 0.03 * s], f(0, -0.065 - jaw * 0.3, 0.075), 1, C.dark, 0, 0.15, [8, 6]);
        B([0.055 * s, 0.025 * s, 0.055 * s], f(0, -0.1 - jaw, 0.045), 1, col, 1, 0.12, [8, 6]);
        fine(() => {
          for (let i = -2; i <= 2; i++)
            B([0.007 * s, 0.012 * s, 0.006 * s], f(i * 0.014, -0.05, 0.1), 1, C.bone, 0, 0, [4, 3]);
        });
      } else if (eyes !== false) {
        fine(() => {
          for (const sx of [-1, 1])
            B([0.012 * s, 0.009 * s, 0.006 * s], f(sx * 0.035, 0.02, 0.092), 1, C.dark, 0, 0, [5, 4]);
        });
      }
    },
    // hair: 'tufts' (patchy, zombies), 'short', 'long'
    hair({ col, p = [0, 1.63, 0.04], style = 'short', seed = 0 } = {}) {
      if (style === 'tufts') {
        const R = rng(seed + 3);
        for (let i = 0; i < (lo ? 2 : 5); i++) {
          const a = R() * TAU,
            e = 0.3 + R() * 0.9;
          B(
            [0.045, 0.03, 0.045],
            [
              p[0] + Math.sin(a) * Math.cos(e) * 0.085,
              p[1] + Math.sin(e) * 0.1,
              p[2] - 0.01 + Math.cos(a) * Math.cos(e) * 0.085 - 0.02,
            ],
            1,
            col,
            0,
            0.5,
            [7, 5],
          );
        }
        return;
      }
      B([0.106, 0.075, 0.108], [p[0], p[1] + 0.05, p[2] - 0.015], 1, col, 0, style === 'long' ? 0.25 : 0.15, [12, 8]);
      if (style === 'long') B([0.1, 0.12, 0.05], [p[0], p[1] - 0.04, p[2] - 0.08], 1, col, 0, 0.3, [10, 8]);
    },
    // arm from shoulder to hand: one continuous tube (shoulder - elbow - wrist), the sleeve / skin boundary is painted on.
    // sleeve: 'long' | 'short' | 'none' | 'torn' (ragged edge at the elbow); col = sleeve colour, skin = skin colour,
    // glove = colour or null, claw = zombie fingers, cuff = cuff colour, r = thickness scale
    arm(
      sx,
      { col, skin, sleeve = 'long', glove = null, claw = false, r = 1, cuff = null, skinFlag = 1, seed = 0 } = {},
    ) {
      const P = S(sx),
        sh = J.sh(sx),
        el = J.el(sx),
        wr = J.wr(sx),
        sk = skinFlag;
      const cut = sleeve === 'long' ? -9 : sleeve === 'none' ? 9 : sleeve === 'short' ? el[1] + 0.12 : el[1] + 0.01,
        jag = sleeve === 'torn' ? 0.04 : 0.008;
      const paint = (x, y, z) => (y + jag * noise3(x * 45 + seed, y * 45, z * 45) > cut ? [...col, 0] : [...skin, sk]);
      B(
        [0.056 * r, 0.05 * r, 0.06 * r],
        [sh[0] * 0.9, sh[1] - 0.02, sh[2]],
        P,
        sleeve === 'none' ? skin : col,
        sleeve === 'none' ? sk : 0,
        0.06,
        [10, 8],
      );
      TC(
        [[sh[0] * 0.98, sh[1] + 0.01, sh[2]], el, wr, [wr[0], wr[1] - 0.04, wr[2] + 0.004]],
        (t) =>
          r *
          (t < 0.45
            ? lerp(0.062, 0.046, t / 0.45)
            : 0.045 + 0.006 * Math.sin(Math.PI * Math.min(1, (t - 0.45) / 0.3)) - 0.012 * smooth(0.6, 1, t)),
        P,
        paint,
        { tub: 12, seed, cap1: false },
      );
      if (sleeve === 'short' || sleeve === 'torn')
        fine(() =>
          rag(0.06 * r, 0.064 * r, sleeve === 'torn' ? 0.07 : 0.05, [el[0] * 0.99, cut + 0.04, el[2]], P, col, {
            jag: sleeve === 'torn' ? 0.06 : 0.01,
            seg: 9,
            rows: 2,
            seed: seed + 5,
            rot: [0.03, 0, sx * 0.06],
          }),
        );
      if (cuff)
        T(
          [
            [wr[0], wr[1] + 0.07, wr[2]],
            [wr[0], wr[1] + 0.01, wr[2]],
          ],
          0.05 * r,
          P,
          cuff,
          0,
          { tub: 2, cap0: false, cap1: false, lump: 0.03 },
        );
      F.hand(sx, { col: glove || skin, skin: glove ? 0 : sk, claw, r });
    },
    hand(sx, { col, skin = 1, claw = false, r = 1 } = {}) {
      const P = S(sx),
        h = J.hand(sx);
      B([0.042 * r, 0.064 * r, 0.027 * r], h, P, col, skin, 0.08, [9, 7]);
      fine(() => {
        B(
          [0.016 * r, 0.038 * r, 0.016 * r],
          [h[0] - sx * 0.008, h[1] + 0.01, h[2] + 0.032],
          P,
          col,
          skin,
          0.05,
          [5, 4],
        );
        if (claw)
          for (let i = -1; i <= 1; i++)
            T(
              [
                [h[0] + i * 0.024, h[1] - 0.04, h[2]],
                [h[0] + i * 0.027, h[1] - 0.1, h[2] + 0.02],
                [h[0] + i * 0.028, h[1] - 0.13, h[2] + 0.055],
              ],
              (t) => 0.013 * (1 - 0.5 * t),
              P,
              col,
              skin,
              { tub: 4, rad: 5, lump: 0 },
            );
      });
    },
    // leg: one continuous tube hip - knee - ankle - into the foot; pants / skin boundary painted on.
    // pants: 'long' | 'torn' | 'shorts' | 'none'; boot = colour | null (bare foot); bootH = boot shaft height above the ankle
    leg(sx, { col, skin, pants = 'long', boot = C.dark, bootH = 0.12, r = 1, seed = 0, cuff = null } = {}) {
      const P = LG(sx),
        hp = J.hip(sx),
        kn = J.kn(sx),
        an = J.an(sx);
      const cut = pants === 'long' ? -9 : pants === 'none' ? 9 : pants === 'shorts' ? kn[1] + 0.14 : kn[1] - 0.07,
        jag = pants === 'torn' ? 0.05 : 0.008;
      const paint = (x, y, z) => (y + jag * noise3(x * 40 + seed, y * 40, z * 40) > cut ? [...col, 0] : [...skin, 1]);
      TC(
        [[hp[0], hp[1] + 0.02, hp[2]], kn, an, [an[0], 0.035, an[2] + 0.015]],
        (t) =>
          r *
          (t < 0.5
            ? lerp(0.08, 0.056, t / 0.5)
            : 0.056 + 0.008 * Math.sin(Math.PI * Math.min(1, (t - 0.5) / 0.3)) - 0.014 * smooth(0.75, 1, t)),
        P,
        paint,
        { tub: 14, seed, cap1: false },
      );
      if (pants === 'torn' || pants === 'shorts')
        fine(() =>
          rag(0.064 * r, 0.068 * r, pants === 'torn' ? 0.08 : 0.05, [kn[0], cut + 0.05, kn[2] + 0.005], P, col, {
            jag: pants === 'torn' ? 0.07 : 0.015,
            seg: 9,
            rows: 2,
            seed: seed + 9,
          }),
        );
      if (cuff)
        T(
          [
            [an[0], an[1] + bootH + 0.05, an[2]],
            [an[0], an[1] + bootH - 0.02, an[2]],
          ],
          0.055 * r,
          P,
          cuff,
          0,
          { tub: 2, lump: 0.03, cap0: false, cap1: false },
        );
      if (boot) {
        if (bootH > 0.05)
          T(
            [
              [an[0], an[1] + bootH, an[2]],
              [an[0], 0.05, an[2] + 0.008],
            ],
            0.051 * r,
            P,
            boot,
            0,
            { tub: 3, lump: 0.03, cap0: false },
          );
        B([0.056 * r, 0.05, 0.122], [an[0], 0.05, an[2] + 0.045], P, boot, 0, 0.05, [10, 7]);
        fine(() => box(0.11 * r, 0.024, 0.24, [an[0], 0.012, an[2] + 0.045], P, C.dark));
      } else B([0.046 * r, 0.04, 0.11], [an[0], 0.04, an[2] + 0.045], P, skin, 1, 0.12, [8, 6]);
    },
    // ---- clothing / gear (all on the torso unless a part is given)
    // hanging skirt / coat tails / ragged shirt hem from y0 down by h; open = front gap angle for open coats
    skirt({
      col,
      y0 = 1.0,
      h = 0.25,
      r0 = 0.19,
      r1 = 0.22,
      jag = 0,
      open = 0,
      sz = 0.72,
      seed = 0,
      flare = 0,
      part = 0,
    } = {}) {
      rag(r0, r1, h, [0, y0, 0], part, col, { jag, open, sz, seed, flare });
    },
    belt({ col = C.leather, y = 0.99, buckle = C.brass, w = 0.19, d = 0.135 } = {}) {
      T(
        Array.from({ length: 9 }, (_, i) => {
          const a = (i / 8) * TAU;
          return [Math.sin(a) * w, y, Math.cos(a) * d];
        }),
        0.026,
        0,
        col,
        0,
        { tub: 16, rad: 4, lump: 0, cap0: false, cap1: false },
      );
      if (buckle) fine(() => box(0.05, 0.045, 0.02, [0, y, d + 0.012], 0, buckle));
    },
    // diagonal strap across the chest from the left shoulder to the right hip (sx flips)
    strap({ col = C.leather, sx = 1, w = 0.03 } = {}) {
      const pts = [
        [sx * 0.15, 1.46, 0.07],
        [sx * 0.02, 1.3, 0.155],
        [-sx * 0.12, 1.08, 0.15],
        [-sx * 0.19, 0.98, 0.02],
        [-sx * 0.05, 1.04, -0.13],
        [sx * 0.1, 1.3, -0.135],
        [sx * 0.15, 1.46, 0.07],
      ];
      T(pts, w * 0.5, 0, col, 0, { tub: 18, rad: 4, lump: 0, sz: 0.5 });
    },
    pouch({ p, col = C.leather, s = 1 } = {}) {
      box(0.08 * s, 0.09 * s, 0.05 * s, p, 0, col);
    },
    collar({ col, y = 1.45, r = 0.1 } = {}) {
      T(
        Array.from({ length: 9 }, (_, i) => {
          const a = (i / 8) * TAU;
          return [Math.sin(a) * r, y + 0.015 * Math.cos(a), Math.cos(a) * r * 0.85 + 0.02];
        }),
        0.035,
        0,
        col,
        0,
        { tub: 12, rad: 5, lump: 0.15, cap0: false, cap1: false },
      );
    },
    // scarf: collar ring + a tail hanging at the back
    scarf({ col, y = 1.46 } = {}) {
      F.collar({ col, y, r: 0.095 });
      fine(() =>
        T(
          [
            [0.03, y - 0.02, -0.1],
            [0.05, y - 0.15, -0.14],
            [0.03, y - 0.3, -0.15],
          ],
          0.035,
          0,
          col,
          0,
          { tub: 4, rad: 5, sx: 1, sz: 0.4 },
        ),
      );
    },
    // hats: 'kettle' (steel brimmed helmet), 'brim' (wide-brim hat), 'hood', 'cap'
    hat(type, { col, col2 = col, p = [0, 1.63, 0.04] } = {}) {
      const [x, y, z] = p;
      if (type === 'kettle') {
        B([0.115, 0.085, 0.12], [x, y + 0.055, z - 0.005], 1, col, 0, 0.02, [14, 8]);
        L.push(
          tag(
            xf(new THREE.CylinderGeometry(0.15, 0.165, 0.022, lo ? 8 : 18), [x, y + 0.035, z], [-0.08, 0, 0]),
            1,
            col,
            0,
          ),
        );
        fine(() =>
          T(
            Array.from({ length: 9 }, (_, i) => {
              const a = (i / 8) * TAU;
              return [x + Math.sin(a) * 0.118, y + 0.04, z + Math.cos(a) * 0.123];
            }),
            0.012,
            1,
            col2,
            0,
            { tub: 12, rad: 4, lump: 0, cap0: false, cap1: false },
          ),
        );
      } else if (type === 'brim') {
        L.push(
          tag(
            xf(new THREE.CylinderGeometry(0.075, 0.1, 0.12, lo ? 7 : 12), [x, y + 0.11, z - 0.01], [-0.12, 0, 0]),
            1,
            col,
            0,
          ),
        );
        L.push(
          tag(
            xf(new THREE.CylinderGeometry(0.19, 0.2, 0.02, lo ? 8 : 18), [x, y + 0.055, z], [-0.12, 0, 0]),
            1,
            col,
            0,
          ),
        );
        fine(() =>
          L.push(
            tag(
              xf(new THREE.CylinderGeometry(0.102, 0.104, 0.025, 12), [x, y + 0.075, z - 0.008], [-0.12, 0, 0]),
              1,
              col2,
              0,
            ),
          ),
        );
      } else if (type === 'hood') {
        D(
          (v) => {
            let Z = v.z;
            if (Z > 0.55) Z = 0.55 + (Z - 0.55) * 0.2;
            v.set(v.x * 0.125, v.y * 0.135, Z * 0.13);
          },
          [x, y + 0.02, z - 0.02],
          1,
          col,
          0,
          [14, 10],
        );
        rag(0.14, 0.21, 0.13, [x, y - 0.07, z - 0.04], 0, col, { open: 1.6, sz: 0.8, seg: 12, rows: 2 });
      } else if (type === 'cap') {
        B([0.108, 0.06, 0.11], [x, y + 0.055, z - 0.01], 1, col, 0, 0.05, [12, 8]);
        box(0.12, 0.012, 0.08, [x, y + 0.045, z + 0.11], 1, col2, [-0.15, 0, 0]);
      }
    },
    // back gear
    quiver({ col = C.leather, fl = C.white } = {}) {
      T(
        [
          [0.09, 1.18, -0.16],
          [0.16, 1.62, -0.19],
        ],
        0.045,
        0,
        col,
        0,
        { tub: 3, lump: 0.04 },
      );
      fine(() => {
        for (let i = 0; i < 4; i++)
          T(
            [
              [0.14 + i * 0.008, 1.55, -0.18 + i * 0.012],
              [0.17 + i * 0.01, 1.7, -0.2 + i * 0.015],
            ],
            0.008,
            0,
            fl,
            0,
            { tub: 1, rad: 3, lump: 0 },
          );
      });
    },
    pack({ col = C.leather, roll = null } = {}) {
      box(0.26, 0.28, 0.12, [0, 1.25, -0.2], 0, col, [0.05, 0, 0]);
      if (roll)
        T(
          [
            [-0.17, 1.42, -0.2],
            [0.17, 1.42, -0.2],
          ],
          0.055,
          0,
          roll,
          0,
          { tub: 3, lump: 0.05 },
        );
    },
    // weapons (part 6). hand at J.hand(-1)
    weapon(type, { wood = C.wood, metal = C.steel, brass = C.brass } = {}) {
      const x = -0.17,
        z = 0.06,
        h = J.hand(-1)[1];
      if (type === 'crossbow') {
        box(0.05, 0.62, 0.07, [x, h - 0.16, z], 6, wood);
        box(0.035, 0.18, 0.06, [x, h + 0.15, z - 0.02], 6, wood, [0.25, 0, 0]);
        T(
          [
            [x - 0.32, h - 0.38, z + 0.01],
            [x - 0.15, h - 0.43, z + 0.01],
            [x, h - 0.45, z + 0.01],
            [x + 0.15, h - 0.43, z + 0.01],
            [x + 0.32, h - 0.38, z + 0.01],
          ],
          (t) => 0.022 - 0.01 * Math.abs(t - 0.5),
          6,
          metal,
          0,
          { tub: 8, rad: 5, lump: 0, sz: 0.6 },
        );
        fine(() => {
          beam([x - 0.31, h - 0.38, z + 0.01], [x, h - 0.2, z + 0.02], 0.008, 0.008, 6, C.white);
          beam([x + 0.31, h - 0.38, z + 0.01], [x, h - 0.2, z + 0.02], 0.008, 0.008, 6, C.white);
          beam([x, h - 0.2, z + 0.045], [x, h - 0.56, z + 0.045], 0.014, 0.014, 6, brass);
        });
      } else if (type === 'rifle') {
        box(0.05, 0.34, 0.08, [x, h + 0.13, z - 0.01], 6, wood, [0.12, 0, 0]);
        box(0.045, 0.3, 0.06, [x, h - 0.12, z], 6, wood);
        T(
          [
            [x, h - 0.05, z + 0.025],
            [x, h - 0.95, z + 0.025],
          ],
          0.013,
          6,
          metal,
          0,
          { tub: 2, rad: 6, lump: 0, cap0: false, cap1: false },
        );
        fine(() => {
          T(
            [
              [x, h + 0.02, z + 0.07],
              [x, h - 0.26, z + 0.07],
            ],
            0.017,
            6,
            C.dark,
            0,
            { tub: 2, rad: 6, lump: 0 },
          );
          box(0.02, 0.04, 0.03, [x, h - 0.02, z + 0.05], 6, brass);
          box(0.02, 0.05, 0.02, [x, h - 0.93, z + 0.045], 6, metal);
        });
      } else if (type === 'club') {
        T(
          [
            [x, h + 0.08, z],
            [x, h - 0.5, z + 0.02],
          ],
          (t) => 0.025 + 0.03 * t,
          6,
          wood,
          0,
          { tub: 4, lump: 0.2 },
        );
      }
    },
    wound({ p, s = 1, part = 0 } = {}) {
      B([0.045 * s, 0.055 * s, 0.025 * s], p, part, C.blood, 0, 0.3, [8, 6]);
    },
  };
  build(F);
  return mergeGeometries(L);
}
