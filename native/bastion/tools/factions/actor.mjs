// Poses a body of the factions from what is wanted of it: where the hips are, how the trunk turns, where hands and feet
// go and how its weapon points. Hands and feet are solved, so soles stay on the ground and two hands on one gun.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { Pose, turn } from '../companions/limbs.mjs';
import { smooth } from '../companions/skeleton.mjs';

const ONE = new Vector3(1, 1, 1);
const SIDES = { L: 1, R: -1 };
const vec = (p) => new Vector3(...p);
const place = (p, q) => new Matrix4().compose(p, q, ONE);

/** Rotation that carries the direction `a` with the hinge `n` to the direction `b` with the hinge `m`. */
function carry(a, n, b, m) {
  const basis = (u, v) => {
    const x = u.clone().normalize();
    const y = v.clone().addScaledVector(x, -v.dot(x)).normalize();
    return new Matrix4().makeBasis(x, y, new Vector3().crossVectors(x, y));
  };
  return new Quaternion().setFromRotationMatrix(basis(b, m).multiply(basis(a, n).transpose()));
}

/**
 * Brings the end of the chain `names` (upper, lower, end) to `target`. The middle joint bends towards `pole`, which is
 * `rest` in the resting body. `spin` turns the end; without it the end follows the lower link, turned by `extra`.
 */
export function reach(pose, names, target, { pole, rest, spin, extra }) {
  const [u, l, e] = names.map((n) => vec(pose.rig.bones.get(n).at));
  const home = pose.spin(pose.rig.bones.get(names[0]).parent);
  const from = pose.socket(names[0]);
  const way = target.clone().sub(from);
  const [a, b] = [u.distanceTo(l), l.distanceTo(e)];
  // The last few hundredths ease in, so that a limb never snaps straight.
  const full = a + b;
  const start = full * 0.94;
  const d = way.length();
  const long = d > start ? start + full * 0.055 * (1 - Math.exp(-(d - start) / (full * 0.055))) : d;
  const r = Math.max(Math.abs(a - b) * 1.05, long);
  way.normalize();
  const hinge = new Vector3().crossVectors(way, pole).normalize();
  const out = new Vector3().crossVectors(hinge, way).normalize();
  const cos = Math.min(1, Math.max(-1, (a * a + r * r - b * b) / (2 * a * r)));
  const middle = from
    .clone()
    .addScaledVector(way, a * cos)
    .addScaledVector(out, a * Math.sqrt(1 - cos * cos));
  const end = from.clone().addScaledVector(way, r);
  const still = (p, q) => new Vector3().crossVectors(q.clone().sub(p).normalize(), rest).normalize();
  const upper = carry(l.clone().sub(u), still(u, l), middle.clone().sub(from), hinge);
  const lower = carry(e.clone().sub(l), still(l, e), end.clone().sub(middle), hinge);
  pose.set(names[0], home.clone().invert().multiply(upper));
  pose.set(names[1], upper.clone().invert().multiply(lower));
  pose.set(names[2], spin ? lower.clone().invert().multiply(spin) : (extra ?? new Quaternion()));
  return end;
}

/** Channels nobody asked for: the resting body. Every place is a share of the height. */
export function resting(rig, high) {
  const at = (name) => rig.bones.get(name).at.map((v) => v / high);
  const none = [0, 0, 0];
  const out = { hips: none, lean: none, waist: none, chest: none, head: none, loose: [0], flat: [0.045, 0.05] };
  for (const [s, k] of Object.entries(SIDES)) {
    out[`hand${s}`] = [...at(`Hand${s}`)];
    out[`wrist${s}`] = none;
    out[`pole${s}`] = [0.35 * k, -0.25, -1];
    out[`curl${s}`] = [0];
    // Forward, up, aside, toes down, toes out.
    out[`foot${s}`] = [0, 0, 0, 0, 0];
  }
  return out;
}

/** A shaft lies across the palm, its head at the thumb. */
export const HELD = turn(Math.PI / 2);
/**
 * `kit`: { share: where the left hand takes the weapon too, in metres of its own space, under: how that hand is turned,
 * hollow: the palm beside its joint }. Positions of hands and of the weapon belong to the chest and move with it.
 */
export function posed(rig, high, now, kit = {}) {
  const pose = new Pose(rig);
  const rest = (name) => vec(rig.bones.get(name).at);
  pose.root(
    turn(...now.lean),
    rig.hips,
    now.hips.map((v) => v * high),
  );
  pose.set('Waist', turn(...now.waist));
  pose.set('Chest', turn(...now.chest));
  pose.set('Neck', turn(...now.head));
  const chest = pose
    .frame('Chest')
    .clone()
    .multiply(new Matrix4().makeTranslation(rest('Chest').negate()));
  const facing = pose.spin('Chest');
  // Fallen hands lie on the ground. Pressed into it they would hold the body up in the air.
  const loose = smooth(0, 1, now.loose[0]);
  const inside = (p) => {
    const at = vec(p).multiplyScalar(high).applyMatrix4(chest);
    at.y += loose * Math.max(0, now.flat[0] * high - at.y);
    return at;
  };
  const arm = (s, target, spin) =>
    reach(pose, [`Arm${s}`, `Elbow${s}`, `Hand${s}`], target, {
      pole: vec(now[`pole${s}`])
        .lerp(new Vector3(SIDES[s], 0, 0), loose)
        .applyQuaternion(facing),
      rest: new Vector3(0.35 * SIDES[s], -0.25, -1),
      spin,
      extra: turn(...now[`wrist${s}`]),
    });
  if (now.aim) grip(now, kit, { rest, inside, facing, arm });
  else arm('R', inside(now.handR));
  if (!(now.aim && kit.share)) arm('L', inside(now.handL));
  for (const [s, k] of Object.entries(SIDES)) {
    if (rig.bones.has(`Grip${s}`)) pose.set(`Grip${s}`, turn(0, 0, -k * now[`curl${s}`][0]));
    step(pose, s, now, high);
  }
  return pose;
}

function grip(now, kit, { rest, inside, facing, arm }) {
  const weapon = facing.clone().multiply(turn(...now.aim));
  const hand = weapon.clone().multiply(HELD.clone().invert());
  const palm = rest('Held').sub(rest('HandR'));
  const at = inside(now.held);
  const wrist = at.clone().sub(palm.clone().applyQuaternion(hand));
  const real = arm('R', wrist, hand);
  if (!kit.share) return;
  // Where the right hand really is decides where the gun is, and that where the left hand goes.
  const origin = real.add(palm.applyQuaternion(hand));
  const under = weapon.clone().multiply(turn(...kit.under));
  const left = vec(kit.share).applyMatrix4(place(origin, weapon));
  const hollow = rest('GripL').sub(rest('HandL')).add(vec(kit.hollow));
  const free = inside(now.handL);
  const holds = now.holds[0];
  const taken = left.sub(hollow.applyQuaternion(under));
  arm('L', free.lerp(taken, holds), facing.clone().slerp(under, holds));
}

/** Planted soles belong to the ground. As the body falls (`loose`) the legs go with the hips instead. */
function step(pose, s, now, high) {
  const names = [`Thigh${s}`, `Knee${s}`, `Foot${s}`];
  const [ahead, up, aside, tip, out] = now[`foot${s}`];
  const k = SIDES[s];
  const foot = vec(pose.rig.bones.get(names[2]).at);
  const toe = vec(pose.rig.bones.get(`Toe${s}`).at);
  const spin = turn(tip, k * out);
  // The heel comes up over the ball of the foot.
  const ball = toe.clone().sub(foot);
  const over = tip > 0 ? ball.clone().sub(ball.clone().applyQuaternion(spin)) : new Vector3();
  const base = pose.frame('Base');
  const shift = new Vector3(k * aside, up, ahead).multiplyScalar(high);
  const planted = foot.clone().add(shift).add(over);
  const carried = foot.clone().add(shift).applyMatrix4(base);
  const loose = smooth(0, 1, now.loose[0]);
  carried.y = now.flat[1] * high;
  const hips = pose.spin('Base');
  const free = hips.clone().multiply(turn(tip, k * out));
  reach(pose, names, planted.lerp(carried, loose), {
    pole: new Vector3(k * Math.sin(out) + 0.05 * k, 0, 1).applyQuaternion(new Quaternion().slerp(hips, loose)),
    rest: new Vector3(0.05 * k, 0, 1),
    spin: spin.clone().slerp(free, loose),
  });
  pose.set(`Toe${s}`, turn(-Math.max(0, Math.min(tip, 0.9)) * (1 - loose)));
}

/** How far a thigh points ahead of straight down, seen from the hips. */
export function thigh(pose, s) {
  const [a, b] = [`Thigh${s}`, `Knee${s}`].map((n) => new Vector3().setFromMatrixPosition(pose.frame(n)));
  const rest = (n) => vec(pose.rig.bones.get(n).at);
  const angle = (d) => Math.atan2(d.z, -d.y);
  const way = b.sub(a).applyQuaternion(pose.spin('Base').invert());
  return angle(way) - angle(rest(`Knee${s}`).sub(rest(`Thigh${s}`)));
}
