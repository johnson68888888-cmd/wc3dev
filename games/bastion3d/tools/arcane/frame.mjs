// Turns a row of the body tables (body-*.mjs) into an actor the court's bake understands: joints, skin and cloth.
// Places are in the delivered file's units, ahead, up, right; the left side mirrors the right one.
import { bind, skeleton } from '../tide/bind.mjs';
import { figureAct, figureBones, figureGrip, figureSkin, heads, placer, tipsOf } from '../tide/figure.mjs';

const FINGERS = ['Index', 'Mid', 'Ring', 'Pinky', 'Thumb'];
const THICK = { hips: 0.06, waist: 0.045, spine: 0.05, chest: 0.06, neck: 0.025, head: 0.05, clav: 0.025, arm: 0.036 };
Object.assign(THICK, { fore: 0.04, hand: 0.02, finger: 0.0055, thigh: 0.035, calf: 0.028, foot: 0.025, toe: 0.02 });

/** A finger from its knuckle to its tip, a little arched. */
function digit([a, b]) {
  const at = (u) => a.map((x, k) => x + (b[k] - x) * u);
  const arch = ([x, y, z], up) => [x, y, z + up];
  return [a, arch(at(0.42), 0.0015), arch(at(0.72), 0.001), b];
}
function sideOf({ arm, hand, leg }) {
  const [Clavicle, Upperarm, Forearm, Hand] = arm;
  const [Thigh, Calf, Foot, ToeBase] = leg;
  const digits = Object.fromEntries(FINGERS.map((f, i) => [f, digit(hand[i])]));
  return { Clavicle, Upperarm, Forearm, Hand, ...digits, Thigh, Calf, Foot, ToeBase };
}
function trunkOf([Hip, Waist, Spine01, Spine02, NeckTwist01, Head]) {
  return { Hip, Waist, Spine01, Spine02, NeckTwist01, Head };
}

/** Every chain of loose parts with its side: [name, carrier, ...places, options]. */
function chainsOf({ loose = {}, pairs = {}, mid = 0 }) {
  const flip = ([x, y, z]) => [x, y, 2 * mid - z];
  const one = Object.entries(loose).map(([n, c]) => ({ n, ...c }));
  const two = Object.entries(pairs).flatMap(([n, c]) => [
    { ...c, n: `${n}R`, by: c.by.replace('?', 'R') },
    { ...c, n: `${n}L`, by: c.by.replace('?', 'L'), at: c.at.map(flip) },
  ]);
  return [...one, ...two];
}

/** Moves the left forearm and hand, where the artist did not mirror them. */
function shiftLeft(joints, by) {
  for (const [name, at] of joints)
    if (/^L_(Forearm|Hand|Index|Mid|Ring|Pinky|Thumb)/.test(name)) {
      const much = name === 'L_Forearm' ? 0.4 : 1;
      joints.set(
        name,
        at.map((x, k) => x + by[k] * much),
      );
    }
}

const legs = (k) =>
  ['R', 'L'].flatMap((s) => [
    [`Thigh${s}`, `Calf${s}`, 0.045 * k],
    [`Calf${s}`, `Foot${s}`, 0.038 * k],
  ]);

/** What a bone belongs to: an arm, a leg, one kind of cloth, hair, or the trunk. */
function kinds(ropes) {
  const loose = new Map(ropes.map((c) => [c.n, /^(Fore|Arm)/.test(c.by) ? `arm${c.by.at(-1)}` : `on${c.by}`]));
  return (bone) => {
    const rope = loose.get(bone.replace(/\d$/, ''));
    if (rope) return rope;
    if (/^(Arm|Fore|Twist|Hand|Index|Mid|Ring|Pinky|Thumb)/.test(bone)) return `arm${bone.at(-1)}`;
    if (/^(Thigh|Calf|Foot|Toe)/.test(bone)) return `leg${bone.at(-1)}`;
    return bone.replace(/[RL]$/, '');
  };
}
const HELD = { arm: /^(Clav|Chest)$/, leg: /^Hips$/ };
/** Whether two kinds only touch: a sleeve on a skirt, a braid on a shoulder, a hem on a boot. */
function touching(a, b) {
  if (a === b) return false;
  const limb = [a, b].find((k) => /^(arm|leg)/.test(k));
  if (limb) return !HELD[limb.slice(0, 3)].test(limb === a ? b : a);
  const rope = [a, b].find((k) => k.startsWith('on'));
  if (!rope) return false;
  const other = rope === a ? b : a;
  if (other.startsWith('on')) return true;
  if (rope === 'onHead') return !/^(Head|Neck)$/.test(other);
  return rope === 'onHips' && /^(Chest|Clav|Neck|Head)$/.test(other);
}

/** `spec`: see body-lord.mjs. */
export function figure(spec) {
  const { id, height, tool, trunk, mid = 0, crown, toe, thick, soft = 6, rule } = spec;
  const T = trunkOf(trunk);
  const S = sideOf(spec);
  const ropes = chainsOf(spec);
  return {
    id,
    height,
    size: spec.size / height,
    tool,
    build(body) {
      const joints = heads(T, S, mid);
      if (spec.left) shiftLeft(joints, spec.left);
      const rows = ropes.flatMap(({ n, by, at }) =>
        at.slice(0, -1).map((p, i) => [`${n}${i + 1}`, i ? `${n}${i}` : by, p]),
      );
      skeleton(body, figureBones(body, joints, rows));
      const to = placer(body);
      const skin = figureSkin(body, { ...THICK, ...thick }, tipsOf(T, S, { crown, toe, mid }));
      for (const { n, by, at, r = 0.022 } of ropes)
        for (let i = 0; i < at.length - 1; i++)
          skin[`${n}${i + 1}`] = [r * body.scale, to.vector(at[i + 1]), by === 'Head'];
      const back = (p) => [p.x / body.scale, p.y / body.scale + body.low, p.z / body.scale];
      const kind = kinds(ropes);
      const apart = (a, b) => a !== b && touching(kind(a), kind(b));
      bind(body, skin, { soft, apart, crease: 0.12, rule: rule && ((p) => rule(...back(p))) });
    },
    chains: (to) =>
      ropes
        .filter((c) => !c.still)
        .map(({ n, at, stiff = 48, drag = 7.5, most = 28, free, weight = 0.32, floor = 0.02 }) => ({
          bones: at.slice(0, -1).map((_, i) => `${n}${i + 1}`),
          tip: to(at.at(-1)),
          stiff,
          drag,
          most,
          weight,
          floor,
          limbs: free ? [] : legs(to.scale),
        })),
    grip: figureGrip,
    act: figureAct,
  };
}
