// The warden's rig: the great shoulder guard, a half cape in three strips and the loin cloth.
import { act, bipedBones, gripOf, wring } from './biped.mjs';
import { ease } from './pose.mjs';
import { relax, reweigh } from './rig.mjs';

const H = 2.8 / 0.98;
/** Three strips of cape, and the loin cloth: root, folds and hem. */
const CAPE = {
  R: 0.1,
  M: 0,
  L: -0.1,
};
const spot = (p) => p.map((x) => x * H);
const capeAt = (z) => [
  [-0.045, 0.72, z],
  [-0.07, 0.52, z * 1.15],
  [-0.08, 0.33, z * 1.3],
];
const capeTip = (z) => [-0.09, 0.08, z * 1.4];
const LOIN = [0.135, 0.56, 0];

const give = (w, i, x) => w.set(i, (w.get(i) ?? 0) + x);
const thin = (w, by) => {
  for (const [i, x] of [...w]) w.set(i, x * (1 - by));
};
/** Share of the rigid shoulder guard in `p`, whose rim hangs clear of the arm. */
function guardAt(p) {
  const y = p.y / H;
  const rim = ease(0.052, 0.064, Math.hypot(p.x / H - 0.046, p.z / H - 0.19));
  return ease(0.1, 0.13, p.z / H) * Math.max(ease(0.685, 0.72, y), ease(0.63, 0.66, y) * rim);
}
function isCape(p) {
  const back = (-0.028 - 0.03 * ease(0.62, 0.42, p.y / H)) * H;
  return ease(back + 0.012 * H, back - 0.01 * H, p.x) * ease(0.8 * H, 0.7 * H, p.y);
}
/** Hands `cape` of the weight at `p` to the three strips and their folds. */
function toCape(w, b, p, cape) {
  const u = Math.min(1, Math.max(-1, p.z / (0.115 * H)));
  const across = { R: Math.max(0, u), L: Math.max(0, -u), M: 1 - Math.abs(u) };
  const second = ease(0.62, 0.48, p.y / H);
  const third = ease(0.42, 0.26, p.y / H);
  thin(w, cape);
  for (const [s, share] of Object.entries(across)) {
    give(w, b(`Cape${s}1`), cape * share * (1 - second));
    give(w, b(`Cape${s}2`), cape * share * second * (1 - third));
    give(w, b(`Cape${s}3`), cape * share * third);
  }
}
function toLoin(w, b, p) {
  const y = p.y / H;
  if (y >= 0.55 || y <= 0.22 || Math.abs(p.z) >= 0.055 * H || p.x <= 0.07 * H) return;
  const take = ease(0.055, 0.04, Math.abs(p.z) / H) * ease(0.55, 0.5, y) * ease(0.07, 0.095, p.x / H);
  thin(w, take);
  give(w, b('Loin1'), take);
}
function wardenSkin(body) {
  const b = (n) => body.at.get(n);
  const p3 = body.position;
  // tatters low on the cape that the binder tied to the trunk or an arm
  const upper = [...body.at].filter(([n]) => /^(Waist|Spine|Chest|Clav|Arm|Fore|Twist)/.test(n)).map(([, i]) => i);
  const above = (w) => upper.reduce((sum, i) => sum + (w.get(i) ?? 0), 0);
  reweigh(body, (p, w) => {
    wring(body, w, p);
    const plate = guardAt(p);
    if (plate > 0) {
      thin(w, plate);
      give(w, b('Guard'), plate);
      if (plate > 0.98) return;
    }
    const cape = Math.max(isCape(p), p.y < 0.53 * H && p.x < 0.03 * H ? above(w) : 0);
    if (cape > 0) toCape(w, b, p, cape);
    else toLoin(w, b, p);
  });
  const soft = (v) => {
    const [x, y, z] = [p3[v * 3] / H, p3[v * 3 + 1] / H, p3[v * 3 + 2] / H];
    if (z > 0.1 && y > 0.68) return 0;
    if (x < -0.01 && y < 0.82) return 1;
    return y < 0.58 && y > 0.2 && Math.abs(z) < 0.07 && x > 0.05 ? 0.7 : 0;
  };
  relax(body, soft, 3);
}

export const wardenBody = {
  id: 'H04',
  height: 2.8,
  tool: { id: 'H04W', length: 2.05, grip: 0.42 },
  flag: { id: 'H04B', length: 2.25, bone: 'Chest', seat: [-0.36, 1.68, 0] },
  bones: (heads) => [
    ...bipedBones(heads),
    ...Object.entries(CAPE).flatMap(([s, z]) => {
      const [a, b, c] = capeAt(z).map(spot);
      return [
        [`Cape${s}1`, 'Chest', a],
        [`Cape${s}2`, `Cape${s}1`, b],
        [`Cape${s}3`, `Cape${s}2`, c],
      ];
    }),
    ['Loin1', 'Hips', spot(LOIN)],
    ['Guard', 'ClavR', 'R_Upperarm'],
  ],
  skin: wardenSkin,
  chains: [
    ...Object.entries(CAPE).map(([s, z]) => ({
      bones: [1, 2, 3].map((k) => `Cape${s}${k}`),
      tip: spot(capeTip(z)),
      stiff: 30,
      drag: 5.4,
      sail: 1.3,
      most: 38,
      floor: 0.05,
      limbs: ['R', 'L']
        .flatMap((l) => [
          [`Thigh${l}`, `Calf${l}`, 0.085 * H],
          [`Calf${l}`, `Foot${l}`, 0.065 * H],
        ])
        .concat([['Hips', 'Chest', 0.115 * H]]),
    })),
    {
      bones: ['Loin1'],
      tip: spot([0.145, 0.24, 0]),
      stiff: 90,
      drag: 7,
      most: 40,
      limbs: ['R', 'L'].map((l) => [`Thigh${l}`, `Calf${l}`, 0.07 * H]),
    },
  ],
  grip: (pose, tool) => gripOf(pose, 'R', tool.thick),
  act: (pose, key, grip) => {
    const miss = act(pose, key, grip);
    // the plate gives way to a raised arm by half
    pose.q[pose.id('Guard')].identity().slerp(pose.q[pose.id('ArmR')], 0.45);
    pose.solve();
    return miss;
  },
};
