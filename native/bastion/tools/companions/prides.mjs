// Four-legged companions. The pelvis carries the hind legs and the tail, the chest carries the shoulders and the neck,
// and the middle stays quiet under a saddle. Every paw is solved from its place on the ground.
import { Vector3 } from 'three';
import { carriage } from './carriage.mjs';
import { shapes } from './forms.mjs';
import { plans, skin, stations, trail } from './hide.mjs';
import { limb, Pose, turn } from './limbs.mjs';
import { smooth, TAU } from './skeleton.mjs';
import { gaits, tread } from './stride.mjs';
import { plumes, tails } from './tails.mjs';

/** The panther looks over its shoulder in the source. Its neck and head bring the face back to the front. */
const askew = { panther: [-0.34, -0.777] };

function appendages(key, clip, t, body) {
  const pose = {};
  const angle = TAU * t;
  const go = clip === 'Walk' ? 1 : 0;
  const strain = body.pitch + body.chest[0];
  const calm = clip === 'Die' ? 1 - (body.fall ?? 0) : 1;
  // The tail streams out behind a run and swings idly otherwise. It lags what the pelvis has just done.
  const clear = key === 'charger' || key === 'tiger' ? 0.16 : 0.05;
  const lift = clear * (0.4 + 0.85 * go) - 0.7 * strain;
  pose.Tail = [lift + 0.075 * Math.cos(angle - 0.4), (0.3 - 0.14 * go) * calm * Math.sin(angle), 0];
  pose.Brush = [0.08 + 0.05 * go + 0.13 * Math.cos(angle - 1.3), (0.42 - 0.16 * go) * calm * Math.sin(angle - 1.1), 0];
  if (key === 'elephant') {
    const call = clip === 'Attack' ? smooth(0.3, 0.57, t) * (1 - smooth(0.66, 0.96, t)) : 0;
    const guard = clip === 'Hit' ? Math.sin(Math.PI * t) : 0;
    pose.Trunk = [0.06 * Math.cos(angle) - 0.4 * call - 0.15 * guard, 0.09 * Math.sin(angle) * calm, 0];
    pose.Coil = [0.08 * Math.cos(angle - 0.7) - 0.62 * call - 0.3 * guard, 0.09 * Math.sin(angle - 0.6) * calm, 0];
    pose.Curl = [0.12 * Math.cos(angle - 1.4) - 0.7 * call - 0.4 * guard, 0.11 * Math.sin(angle - 1.2) * calm, 0];
  }
  return pose;
}

const toes = [0.026, 0.026, -0.026, 0.026];

/** A body on its side takes its legs along, half folded, the upper pair a little less. */
function slump(pose, { f, s, x, heel, ankle }, fall, target, foot) {
  const curl = f ? 0.055 + 0.03 * s : -0.02 - 0.035 * s;
  const limp = new Vector3(x * 0.86, heel + 0.075 + 0.012 * s, ankle + curl).applyMatrix4(pose.frame('Base'));
  const k = smooth(0, 0.8, fall);
  target.lerp(limp, k);
  // The legs of the lower side fold under the body and not into the ground.
  target.y = Math.max(target.y, heel);
  return foot.slerp(pose.spin('Base').multiply(turn(f ? 0.7 : 0.3)), k);
}

/** Forward, up and toes down of a paw. The two forefeet of a blow or a landing never move as one. */
function footfall(key, clip, t, { f }, i, body) {
  if (clip === 'Walk') return tread(key, i, t);
  const own = clip === 'Attack' ? carriage(key, clip, Math.min(1, Math.max(0, t + (f ? toes[i] : 0)))) : body;
  return (f ? own.fore : own.hind) ?? [0, 0, 0];
}

function paws(pose, key, limbs, clip, t, body) {
  const fall = body.fall ?? 0;
  for (const [i, leg] of limbs.entries()) {
    const { f, x, y, heel, ankle, name } = leg;
    const [z, up, tip] = footfall(key, clip, t, leg, i, body);
    const target = new Vector3(x, heel + up - gaits[key][3][i], ankle + z);
    const foot = fall > 0 ? slump(pose, leg, fall, target, turn(tip)) : turn(tip);
    // The blade and the thigh start each swing, which lengthens the step before the lower leg is asked for more.
    const reach = Math.atan2(z - body.on, y - heel);
    pose.set(`${name}Top`, turn(-reach * (f ? 0.42 : 0.36) * (1 - fall)));
    limb(pose, [name, `${name}Knee`, `${name}Paw`], target, foot, f ? 1 : -1);
  }
}

function cycle(rig, limbs, clip, t) {
  const { key } = rig;
  const body = carriage(key, clip, t);
  const [y, rear, front] = shapes[key];
  const fall = body.fall ?? 0;
  const pose = new Pose(rig);
  // A blow turns about the hips, a stride about the middle.
  const pivot = clip === 'Walk' || clip === 'Idle' ? (rear + front) / 2 : rear;
  pose.root(turn(body.pitch, body.yaw, body.roll + 1.44 * fall), [0, y, pivot], [body.side, body.up, body.on]);
  const [a, b] = askew[key] ?? [0, 0];
  pose.set('Pelvis', turn(...body.pelvis));
  pose.set('Chest', turn(...body.chest));
  pose.set('Neck', turn(body.neck[0], body.neck[1] + a, body.neck[2]));
  pose.set('Head', turn(body.head[0], body.head[1] + b, body.head[2]));
  paws(pose, key, limbs, clip, t, body);
  const extra = appendages(key, clip, t, body);
  if (key === 'fox') tails(extra, clip, t);
  return { ...extra, ...pose.local };
}

export function beast(r) {
  const { key } = r;
  const plan = plans[key];
  const spot = ([y, z]) => [0, y, z];
  r.joint('Pelvis', 'Base', spot(plan.loin));
  r.joint('Chest', 'Base', spot(plan.withers));
  r.joint('Neck', 'Chest', spot(plan.neck));
  r.joint('Head', 'Neck', spot(plan.poll));
  if (key === 'fox') plumes(r);
  const limbs = stations(key);
  for (const { name, x, y, z, h, knee, heel, ankle, f, top } of limbs) {
    r.joint(`${name}Top`, f ? 'Chest' : 'Pelvis', [x, ...top]);
    r.joint(name, `${name}Top`, [x, y, z]);
    r.joint(`${name}Knee`, name, [x, h, knee]);
    r.joint(`${name}Paw`, `${name}Knee`, [x, heel, ankle]);
  }
  if (key !== 'fox') {
    r.joint('Tail', 'Pelvis', [0, shapes[key][0] * 1.19, trail[key]]);
    r.joint('Brush', 'Tail', [0, shapes[key][0] * 0.84, (trail[key] - 0.5) / 2]);
  }
  if (key === 'elephant') {
    r.joint('Trunk', 'Head', [0, 0.32, 0.305]);
    r.joint('Coil', 'Trunk', [0, 0.225, 0.338]);
    r.joint('Curl', 'Coil', [0, 0.13, 0.345]);
  }
  r.bind((...p) => skin(key, limbs, ...p));
  for (const [name, duration] of Object.entries({
    Idle: 2.38,
    Walk: 0.72,
    Attack: 0.95,
    Arrive: 1.04,
    Hit: 0.42,
    Die: 1.12,
  })) {
    r.clip(name, duration, (t) => cycle(r, limbs, name, t), name === 'Walk' || name === 'Attack' ? 84 : 52);
  }
}
