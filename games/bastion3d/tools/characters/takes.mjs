// Hand-selected source windows. Attack fractions mark the start of anticipation, contact and recovery.
import { Euler, Quaternion } from 'three/webgpu';
import { ZOMBIE } from '../../src/data/zombies.ts';
import { ease } from './anatomy.mjs';
import { req } from './deps.mjs';

const lurch = 'M/Mutant Walking';
const breath = 'M/Mutant Breathing Idle';
const shamble = 'M/Zombie Idle';
const rush = 'M/Zombie Running';
const march = 'Q/Walk_Formal_Loop';
const walk = 'Q/Walk_Loop';
const sword = 'M/Great Sword Walk';
const swipe = 'M/Mutant Swiping';
const bash = 'M/Standing Melee Attack Downward';
const claw = 'M/Zombie Attack';
const roar = 'M/Mutant Roaring';
const shield = 'M/Sword And Shield Idle';
const shieldStep = 'M/Sword And Shield Walk';
const spell = 'M/Standing 2H Magic Area Attack 01';
// Idle, stride, strike, crop, torso weight, left and right arm weights, death reaction.
const roles = {
  '00C': ['Q/Pistol_Idle_Loop', 'Q/Jog_Fwd_Loop', 'Q/Pistol_Shoot', [0, 0.17, 1], 0.38, 0.03, 0.04, 'Q/Hit_Chest'],
  '01A': ['Q/Pistol_Aim_Neutral', march, 'Q/Pistol_Shoot', [0, 0.12, 0.81], 0.28, 0.02, 0.025, 'M/Reaction'],
  '02C': [
    shield,
    shieldStep,
    'M/Sword And Shield Slash',
    [0.18, 0.49, 0.79],
    0.66,
    0.19,
    0.54,
    'M/Sword And Shield Impact',
  ],
  '03C': ['Q/Idle_Torch_Loop', walk, bash, [0.09, 0.36, 0.66], 0.53, 0.35, 0.18, 'Q/Hit_Head'],
  '04': ['M/Unarmed Idle', 'Q/Jog_Fwd_Loop', 'Q/Pistol_Shoot', [0, 0.15, 0.97], 0.35],
  '05': [shield, shieldStep, 'M/Sword And Shield Attack', [0.11, 0.46, 0.71], 0.46],
  '06': ['Q/Sword_Idle', 'Q/Sprint_Loop', 'Q/Sword_Attack', [0.06, 0.28, 0.52], 0.49],
  '07': ['M/Sword And Shield Power Up', sword, bash, [0.04, 0.36, 0.73], 0.39],
  '08': [shamble, rush, swipe, [0.17, 0.44, 0.72], 0.66],
  '10A': [shamble, lurch, claw, [0.23, 0.32, 0.48], 0.57, 0.31, 0.61, 'M/Zombie Reaction Hit'],
  '11A': ['Q/Crouch_Idle_Loop', walk, 'Q/Push_Loop', [0.26, 0.61, 0.95], 0.44, 0.48, 0.46, 'Q/Hit_Head'],
  '12C': [breath, rush, 'M/Mutant Jump Attack', [0.21, 0.44, 0.65], 0.63, 0.58, 0.41, 'M/Zombie Reaction Hit'],
  '13A': [breath, lurch, bash, [0.08, 0.36, 0.76], 0.53, 0.16, 0.67, 'Q/Hit_Chest'],
  '14B': [shamble, 'M/Mutant Run', roar, [0.49, 0.71, 0.91], 0.6, 0.45, 0.49, 'M/Reaction'],
  '15B': ['Q/Push_Loop', sword, 'Q/Push_Loop', [0.35, 0.61, 0.95], 0.5, 0.085, 0.06, 'Q/Hit_Chest'],
  '16C': ['Q/Crouch_Idle_Loop', 'M/Mutant Run', swipe, [0.26, 0.44, 0.66], 0.61, 0.32, 0.82, 'Q/Hit_Head'],
  '17B': ['Q/Sword_Idle', march, 'Q/Punch_Cross', [0, 0.27, 0.85], 0.52, 0.37, 0.83, 'M/Reaction'],
  '18C': [breath, lurch, swipe, [0.22, 0.49, 0.85], 0.59, 0.81, 0.48, 'M/Zombie Reaction Hit'],
  '19C': ['Q/Spell_Simple_Idle_Loop', march, spell, [0.15, 0.6, 0.91], 0.49, 0.58, 0.42, 'Q/Hit_Chest'],
  19: [roar, lurch, 'M/Mutant Jump Attack', [0.19, 0.44, 0.75], 0.48],
};
export async function readTakes(file) {
  const { NodeIO } = req('@gltf-transform/core');
  const { EXTTextureWebP } = req('@gltf-transform/extensions');
  const doc = await new NodeIO().registerExtensions([EXTTextureWebP]).read(file);
  return new Map(
    doc
      .getRoot()
      .listAnimations()
      .map((a) => {
        const tracks = new Map();
        for (const ch of a.listChannels()) {
          if (ch.getTargetPath() === 'rotation')
            tracks.set(ch.getTargetNode().getName(), ch.getSampler().getOutput().getArray());
        }
        return [a.getName(), tracks];
      }),
  );
}
function rotation(tracks, bone, t) {
  const arr = tracks.get(bone);
  const n = arr.length / 4 - 1;
  const f = Math.min(n, Math.max(0, t * n));
  const i = Math.min(n - 1, Math.floor(f));
  return new Quaternion()
    .fromArray(arr, 4 * i)
    .slerp(new Quaternion().fromArray(arr, 4 * i + 4), f - i)
    .normalize();
}
function loop(tracks, bone, t) {
  const v = t - Math.floor(t);
  const q = rotation(tracks, bone, v);
  // Repair imperfect source loops over the last few samples.
  const drift = rotation(tracks, bone, 1)
    .invert()
    .multiply(rotation(tracks, bone, 0));
  return q.multiply(new Quaternion().slerp(drift, ease(0.78, 1, v)));
}
function sourceTime(u, hit, [start, peak, end]) {
  if (u < hit) return start + (peak - start) * (u / hit) ** 1.45;
  return peak + (end - peak) * (1 - ((1 - u) / (1 - hit)) ** 1.38);
}
export function chosen(bank, id, mode, u, hit = ZOMBIE.hitAt) {
  const [idle, step, strike, trim, torso, left, right, flinch] = roles[id];
  const take = [step, strike, flinch, idle][mode];
  const tracks = bank.get(take);
  if (!tracks) throw Error(`Missing ${take} for ${id}`);
  const at = mode === 1 ? sourceTime(u, hit, trim) : mode === 2 ? Math.min(1, u * 1.64) : u;
  const offset = step === 'Q/Sprint_Loop' ? -0.35 : step.startsWith('Q/') ? -0.24 : 0;
  const power =
    mode === 1
      ? ease(0, 0.55 * hit, u) * ease(1, hit + 0.34 * (1 - hit), u)
      : mode === 2
        ? ease(0, 0.12, u) * ease(0.6, 0.23, u)
        : 1;
  const sample = (bone) =>
    mode === 0 ? loop(tracks, bone, u + offset) : mode === 3 ? loop(tracks, bone, u) : rotation(tracks, bone, at);
  return { take, sample, torso, left, right, power };
}
function weight(name, mode, take) {
  const arm = /Arm|Forearm|Clavicle|Wrist/.test(name);
  if (!arm) return take.torso * (name === 'Head' ? 0.46 : name === 'Neck' ? 0.62 : 1);
  const hand = name.endsWith('L') ? take.left : take.right;
  return hand * (name.startsWith('Clavicle') ? 0.47 : name.startsWith('Wrist') ? 0.38 : mode === 3 ? 0.67 : 1);
}
const joints = [
  'Spine',
  'Chest',
  'Neck',
  'Head',
  'ClavicleL',
  'UpperArmL',
  'ForearmL',
  'WristL',
  'ClavicleR',
  'UpperArmR',
  'ForearmR',
  'WristR',
];
export function direct(bank, id, frame, mode, u) {
  const take = chosen(bank, id, mode, u);
  const ready = mode === 1 || mode === 2 ? chosen(bank, id, 3, 0) : take;
  const rest = mode === 1 ? 1 - take.power : mode === 2 ? ease(0.18, 0, u) : 0;
  const contact = mode === 1 ? ease(0.34, 0.54, u) * ease(0.74, 0.58, u) : 0;
  overlay(frame, mode, id, take, ready, rest, contact);
  if (mode === 1) finish(id, frame, contact, u);
  const hip = frame.Pelvis[4];
  const q = take.sample('Pelvis').slerp(ready.sample('Pelvis'), rest);
  hip[0] += q.z * 0.065 * (take.power + rest);
  hip[1] -= Math.min(0.065, Math.abs(q.x) * 0.19) * (take.power + rest);
  hip[2] += Math.min(0.085, Math.max(-0.04, q.x * 0.26)) * (take.power + rest);
  return frame;
}
function overlay(frame, mode, id, take, ready, rest, contact) {
  for (const key of joints) {
    const [x = 0, y = 0, z = 0, order = 'YXZ'] = frame[key] ?? [];
    const local = new Quaternion().setFromEuler(new Euler(x, y, z, order));
    const desired = take.sample(key);
    if (rest) blend(local, ready.sample(key), rest * weight(key, 3, ready), 1.42);
    const guide = /Arm|Forearm|Wrist/.test(key) && ['10A', '12C', '16C', '18C'].includes(id) ? 1 - 0.72 * contact : 1;
    const amount = weight(key, mode, take) * take.power * guide;
    // Keep the authored gaze and grip in control if the motion has a very different rest pose.
    const limit = key.startsWith('Wrist') ? 0.28 : key === 'Head' ? 0.24 : 1.42;
    blend(local, desired, amount, limit);
    frame[key] = new Euler().setFromQuaternion(local, order).toArray();
  }
}
// At a half turn, switching the shortest arc between two samples would flip the elbow.
function blend(q, desired, weight, limit) {
  const angle = q.angleTo(desired);
  q.slerp(desired, ease(Math.PI, 2.18, angle) * Math.min(weight, limit / Math.max(0.001, angle)));
}
function finish(id, frame, contact, u) {
  if (id === '10A') frame.UpperArmL[0] += 0.68 * ease(0.19, 0.38, u) * ease(0.56, 0.38, u);
  if (id === '12C') frame.Head[0] -= 0.12 * contact;
  if (id === '14B') frame.Neck[0] -= 0.23 * contact;
  if (id === '16C') frame.Chest[1] += 0.16 * ease(0.5, 0.64, u) * ease(0.82, 0.64, u);
  if (id === '13A') frame.UpperArmL[0] += 0.5 * ease(0.16, 0.36, u) * ease(0.53, 0.4, u);
}
