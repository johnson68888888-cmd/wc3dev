// Character-specific source windows. Match the pose at the centre sample to the simulation's hit fraction.

import { Quaternion, Vector3 } from 'three/webgpu';
import { LAMENTS } from '../../src/data/father.ts';
import { ZOMBIE } from '../../src/data/zombies.ts';
import { tempo } from './footwork.mjs';
import { loadTake, mq, pos } from './mixamo-source.mjs';
import { ritual } from './titan-motion.mjs';

const plan = {
  // rest, locomotion, strike, fall, anticipation, contact, recovery, look up, lateral travel
  '00C': ['01A', 'march', '00C', 'back', 0.05, 0.82, 0.98, 0.03, 0.72],
  '01A': ['01A', 'pace', '01A', 'fall', 0, 0.46, 1, 0.02, 0.6],
  '02C': ['guard', 'march', '02C', 'fall', 0.02, 0.2, 0.43, 0.02, 0.81],
  '03C': ['quiet', 'pace', '03C', 'back', 0.15, 0.51, 0.74, 0.07, 0.7],
  '11A': ['stand', 'trudge', '11A', 'back', 0.05, 0.55, 0.95, 0.16, 0.86],
  '12C': ['breath', '12C', 'swipe', 'die', 0.17, 0.38, 0.62, 0.19, 0.86],
  '13A': ['breath', 'trudge', '13A', 'die', 0.04, 0.32, 0.56, 0.095, 0.96],
  '14B': ['14B', 'dash', '14B', 'back', 0.14, 0.63, 0.87, 0.11, 0.58],
  '15B': ['guard', 'pace', 'guard', 'fall', 0.07, 0.33, 0.62, 0.02, 0.82],
  '16C': ['quiet', 'pace', '17B', 'back', 0.19, 0.4, 0.68, -0.04, 0.54],
  '17B': ['quiet', 'march', 'quiet', 'fall', 0.05, 0.41, 0.84, -0.04, 0.51],
  '18C': ['quiet', 'pace', 'quiet', 'die', 0.03, 0.33, 0.71, 0.03, 0.42],
};
export const actors = [...Object.keys(plan), '10A', '19C'];
const hit = ZOMBIE.hitAt;
const smooth = (x) => {
  const v = Math.max(0, Math.min(1, x));
  return v * v * (3 - 2 * v);
};
const cycle = (t) => 0.5 - 0.5 * Math.cos(t * 2 * Math.PI);
function timing(id, clip, u, plan) {
  const [, , , , start, peak, end] = plan;
  if (clip === 'Attack') {
    const v =
      u < hit ? start + (peak - start) * (u / hit) ** 1.27 : peak + (end - peak) * (1 - ((1 - u) / (1 - hit)) ** 1.2);
    return [v, smooth(u / 0.17) * smooth((1 - u) / 0.22)];
  }
  if (clip === 'Idle') {
    if (id === '14B') return [0.01 + 0.19 * cycle(u), 1];
    if (id === '16C') return [0.45 + 0.42 * cycle(u), 1];
    return [u, 1];
  }
  if (clip === 'Die') return [Math.min(1, u * 1.12), 1];
  return [u, 1];
}
function offsets(id, clip, u, part) {
  const fire = clip === 'Attack';
  const sway = Math.sin(2 * Math.PI * u);
  const load = cycle(u);
  const push = Math.exp(-(((u - hit) / 0.085) ** 2)) * load;
  const rest = clip === 'Idle';
  const head = part === 'Neck';
  const torso = part === 'Spine2';
  if (head) {
    return look(id, fire, rest, push, sway);
  }
  if (torso && rest) return mq(0.025 * sway + (id === '15B' ? 0.09 : 0), 0.032 * sway, id === '16C' ? 0.12 : 0);
  if (torso && fire) {
    return strike(id, push, sway);
  }
  return null;
}
function fixedFingers(id, key) {
  return (id === '17B' && key.startsWith('RightHandIndex')) || (id === '16C' && key.includes('HandIndex'));
}
function rotation(ctx, key, base, u) {
  const { clip, main, id, idle, phase, weight } = ctx;
  if (fixedFingers(id, key)) return base.clone();
  const sample = (take, t) => take.q(key, t) ?? base.clone();
  const start = idle.q(key, 0) ?? base.clone();
  let q = sample(main, phase);
  if (clip === 'Attack') q = start.slerp(q, id === '00C' ? 0.22 * weight : weight);
  if (id === '15B' && clip !== 'Die' && /Arm|Hand|Shoulder/.test(key)) q = sample(idle, 0);
  if (clip === 'Idle' || clip === 'Walk') q.slerp(sample(main, 0), smooth((u - 0.87) / 0.13));
  // Blend the entire closed walk cycle before solving the two wrists, including the last stride.
  if (clip === 'Walk' && ['00C', '01A'].includes(id) && /Arm|Hand|Shoulder/.test(key)) q = start.slerp(q, 0.11);
  if (clip !== 'Die') {
    const adjust = offsets(id, clip, u, key);
    if (adjust) q.multiply(adjust);
  }
  return q.normalize();
}
function shift(ctx, u) {
  const { clip, main, id, phase, weight } = ctx;
  const move = main.move(phase, clip === 'Walk' || clip === 'Idle');
  move.x *= plan[id][8];
  if (clip === 'Attack') {
    move.x = Math.max(-0.18, Math.min(0.18, move.x)) * weight;
    move.z =
      Math.max(-0.12, Math.min(0.12, move.z)) * weight + (0.11 + (['12C', '16C'].includes(id) ? 0.14 : 0)) * cycle(u);
  }
  if (clip === 'Die') move.z *= 0.72;
  if (clip === 'Walk') move.x -= main.move(0.5, true).x * 0.4;
  return move;
}
export async function animate(rig, clip) {
  const { id, byName } = rig;
  const settings = plan[id];
  const modes = ['Idle', 'Walk', 'Attack', 'Die'];
  if (id === '19C')
    return {
      clip,
      duration:
        LAMENTS.find((s) => s.clip === clip)?.seconds ?? [6, tempo(id).walk, tempo(id).rate, 1][modes.indexOf(clip)],
      frames: Array.from({ length: 41 }, (_, i) => ritual(rig, clip, i)),
    };
  const idle = await loadTake(settings[0]);
  const main = await loadTake(settings[modes.indexOf(clip)]);
  const { rate, walk } = tempo(id);
  const duration = [id === '11A' ? 4.7 : 6, walk, rate, 1][modes.indexOf(clip)];
  const base = new Map([...byName].map(([k, n]) => [k, new Quaternion(...n.getRotation())]));
  const height = pos(byName.get('Hips')).y;
  const frames = Array.from({ length: 41 }, (_, i) => {
    const u = i / 40;
    const [phase, weight] = timing(id, clip, u, settings);
    const ctx = { id, clip, main, idle, phase, weight };
    const at = shift(ctx, u).multiplyScalar(height);
    const pose = new Map();
    for (const [name, q] of base) pose.set(name, rotation(ctx, name, q, u));
    return { pose, at: new Vector3(at.x, height + at.y, at.z) };
  });
  return { clip, duration, frames };
}

function look(id, fire, rest, push, sway) {
  let pitch = plan[id][7];
  if (id === '11A' && fire) pitch += 0.26 * push;
  if (id === '13A' && fire) pitch -= 0.26 * push;
  return mq(-pitch, rest ? sway * (id === '17B' ? 0.42 : 0.12) : 0, id === '11A' ? -0.11 : 0);
}

function strike(id, push, sway) {
  if (id === '01A' || id === '00C') return mq(-0.115 * push, 0.02 * sway, 0);
  if (id === '17B') return mq(0.16 * push, -0.14 * sway);
  if (id === '18C') return mq(0.07 * push, 0.19 * sway);
  if (id === '14B' || id === '11A') return mq(0.34 * push);
  if (id === '12C' || id === '16C') return mq(0.16 * push, 0.1 * sway);

  return null;
}
