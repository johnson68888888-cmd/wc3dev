// The smith's rig: which bones, the leather apron's three strips, and what follows them.
import { act, bipedBones, gripOf, wring } from './biped.mjs';
import { ease } from './pose.mjs';
import { relax, reweigh } from './rig.mjs';

const H = 1.9 / 0.98;
/** Apron strips: where they hang from, their fold and their hem. The front is slit down the middle. */
const APRON = {
  R: [
    [0.13, 0.575, 0.05],
    [0.135, 0.46, 0.055],
    [0.145, 0.31, 0.06],
  ],
  L: [
    [0.13, 0.575, -0.05],
    [0.135, 0.46, -0.055],
    [0.145, 0.31, -0.06],
  ],
  B: [
    [-0.035, 0.575, 0],
    [-0.055, 0.47, 0],
    [-0.075, 0.36, 0],
  ],
};
const spot = (p) => p.map((x) => x * H);

/** The binder tied parts of the apron to the finger tips: those go to the thigh. */
function untie(w, p, digits, b) {
  if (Math.abs(p.z) > 0.185 * H) return;
  for (const [name, i] of digits) {
    const x = w.get(i);
    if (!x) continue;
    w.delete(i);
    const to = b(`Thigh${name.at(-1)}`);
    w.set(to, (w.get(to) ?? 0) + x);
  }
}
/** Which strips own `p`, and how much of the legs' weight they take. */
function strips(p) {
  const below = ease(0.4 * H, 0.33 * H, p.y);
  const front = ease((0.095 + 0.02 * below) * H, (0.13 + 0.005 * below) * H, p.x);
  const back = p.y > 0.33 * H ? ease(0, -0.035 * H, p.x) : 0;
  // the outer edges stay with the leg they lie on
  const free = 0.94 - 0.5 * ease(0.07 * H, 0.14 * H, Math.abs(p.z));
  const take = Math.max(front, back) * ease(0.6 * H, 0.55 * H, p.y) * free;
  const right = ease(-0.012 * H, 0.012 * H, p.z);
  const low = ease(0.53 * H, 0.42 * H, p.y);
  const shares = front > back ? { R: right, L: 1 - right } : { B: 1 };
  const folds = Object.entries(shares).flatMap(([s, x]) => [
    [`Apron${s}1`, x * (1 - low)],
    [`Apron${s}2`, x * low],
  ]);
  return { take, folds };
}
function smithSkin(body) {
  const b = (n) => body.at.get(n);
  const digits = [...body.at].filter(([n]) => /^(Index|Mid|Ring|Pinky|Thumb)\d[RL]$/.test(n));
  const legs = ['ThighR', 'ThighL', 'CalfR', 'CalfL', 'Hips'].map(b);
  reweigh(body, (p, w) => {
    wring(body, w, p);
    untie(w, p, digits, b);
    if (p.y > 0.6 * H || p.y < 0.17 * H) return;
    const { take, folds } = strips(p);
    for (const i of legs) {
      const x = w.get(i);
      if (!x) continue;
      w.set(i, x * (1 - take));
      for (const [name, share] of folds) w.set(b(name), (w.get(b(name)) ?? 0) + x * take * share);
    }
  });
  const p = body.position;
  const cloth = (v) => p[v * 3 + 1] < 0.62 * H && p[v * 3 + 1] > 0.17 * H && Math.abs(p[v * 3 + 2]) < 0.17 * H;
  relax(body, (v) => (cloth(v) ? 1 : 0), 3);
}

export const smithBody = {
  id: 'H01',
  height: 1.9,
  tool: { id: 'H01T', length: 0.84, grip: 0.24 },
  bones: (heads) => [
    ...bipedBones(heads),
    ...Object.entries(APRON).flatMap(([s, [a, b]]) => [
      [`Apron${s}1`, 'Hips', spot(a)],
      [`Apron${s}2`, `Apron${s}1`, spot(b)],
    ]),
  ],
  skin: smithSkin,
  chains: Object.entries(APRON).map(([s, [, , tip]]) => ({
    bones: [`Apron${s}1`, `Apron${s}2`],
    tip: spot(tip),
    stiff: 120,
    drag: 6,
    limbs: ['R', 'L'].map((l) => [`Thigh${l}`, `Calf${l}`, 0.1 * H]),
  })),
  grip: (pose, tool) => gripOf(pose, 'R', tool.thick),
  act,
};
