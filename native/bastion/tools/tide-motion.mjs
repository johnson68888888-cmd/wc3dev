// Sample the guard’s hammer swing and the hunter’s throws on the same clock as the tide attacks.
import { readFileSync as read } from 'node:fs';
import * as T from 'three';
import { drops } from './landing.mjs';
import { place, turned } from './limbs.mjs';

export const maul = new Map(JSON.parse(read('native/bastion/data/bake/maul.json')).map((row) => [row[0], row]));

// Distribute a fast turn over several samples. Keep the attack duration, impact,
// and both ends of every clip. The same clock drives the two hands and the weapon.
function sampleAt(m, d, where) {
  const clip = m.animations.find((a) => a.name === d.clip);
  const step = d.seconds / (d.frames - 1);
  for (const track of clip.tracks) {
    const old = track.createInterpolant();
    const size = track.getValueSize();
    const times = new Float32Array(d.frames);
    const values = new Float32Array(times.length * size);
    for (let i = 0; i < times.length; i++) {
      times[i] = i * step;
      values.set(old.evaluate(where(i, step)), i * size);
    }
    track.times = times;
    track.values = values;
  }
}

// Sample the lead-in to both blows before the last few degrees of rotation.
// Linear interpolation of a half-turn would flatten the hammer between the hands.
export function windup(m) {
  const [blow, slam] = m.deeds;
  const strike = { 5: 5.52, 6: 7.02, 7: 8.1, 8: 8.77, 9: 9.34 };
  const drop = { 10: 10.79, 11: 12.95, 12: 13.69, 13: 14.21, 14: 14.73 };
  sampleAt(m, blow, (i, dt) => (strike[i] ?? i) * dt);
  sampleAt(m, slam, (i, dt) => (drop[i] ?? i) * dt);
}

// A spear reaches its full extension between samples. Sample both sides of that instant
// near the actual release instead of blending the poised arm straight into the recoil.
export function poised(m) {
  for (const d of m.deeds.filter((row) => row.hits.length === 2)) {
    sampleAt(m, d, (i, step) => {
      const t = i * step;
      const beat = d.hits.find((s) => Math.abs(s - t) < step * 0.9999);
      return beat === undefined ? t : beat + (t - beat) * 0.26;
    });
  }
}

// Times on the original tracks, in frames. Spread the fast part of a lunge over its lead-in.
// Keep the contact samples fixed and let the staff clear the shoulder before recoiling.
const lead = {
  'visitor-QE': {
    25: 27,
    26: 28.55,
    27: 28.83,
    28: 29.08,
    199: 199.32,
    200: 201.18,
    201: 201.71,
    202: 202.11,
  },
  'visitor-arc-E01S': {
    25: 25.93,
    26: 27.22,
    27: 27.88,
    102: 104.3,
    103: 105.06,
    104: 105.45,
    105: 105.79,
  },
  'visitor-arc-F1': {
    99: 100.07,
    100: 101.08,
    101: 101.52,
  },
};

// Many contact times fall between the evenly spaced samples. Keep both ends near the
// release so a fast staff doesn't fold back just as the projectile leaves its crystal.
export function poisedCast(m) {
  const retime = lead[m.owner] ?? {};
  for (const d of m.deeds) {
    const dt = d.seconds / (d.frames - 1);
    const offGrid = d.hits.some((t) => Math.abs(t / dt - Math.round(t / dt)) > 0.001);
    if (!offGrid && !Object.keys(retime).some((k) => +k >= d.base && +k < d.base + d.frames)) continue;
    sampleAt(m, d, (i, step) => {
      const f0 = retime[i + d.base];
      if (f0 !== undefined) return (f0 - d.base) * step;
      const time = i * step;
      const at = d.hits.find((t) => Math.abs(time - t) < step * 0.9999);
      if (at === undefined) return time;
      const f = at / step;
      if (Math.abs(f - Math.round(f)) < 0.001) return time;
      return at + (time - at) * 0.18;
    });
  }
}

// Do not shrink a spear through the thrower's face while the shader blends two poses.
export function flights(deeds) {
  return deeds
    .filter((d) => d.hits.length === 2)
    .map((d) => d.hits.map((t) => d.base + (t / d.seconds) * (d.frames - 1)));
}

// Uncurl just before the spear leaves, then catch it on the same frames that hide the mesh in flight.
export function catchSpear(model) {
  const air = flights(model.deeds);
  const release = drops[model.owner].release;
  const blend = T.MathUtils.smoothstep;
  return (i) => {
    let open = i <= 59 ? blend(i, release - 3, release) : 0;
    for (const [a, b] of air) {
      const phase = blend(i, a - 1.9, a + 0.4) * (1 - blend(i, b - 0.65, b + 1.46));
      open = Math.max(open, phase * 0.84);
    }
    model.staff.open(open);
  };
}

// The guard shrugs both shoulders as the counterweight passes overhead.
// Rotate each collarbone without changing its length or rolling the pauldron with the hand.
const lift = [
  [0.07, 0.035],
  [0.135, 0.06],
  [0.21, 0.103],
  [0.31, 0.165],
  [0.49, 0.298],
  [0.66, 0.45],
  [0.61, 0.535],
  [0.326, 0.288],
];

export function shoulders(m) {
  const chains = ['R', 'L'].map((side) =>
    ['Clav', 'Arm', 'Castle'].map((part) => m.scene.getObjectByName(part + side)),
  );
  return {
    bones: chains.flat(),
    move(i) {
      const row = lift[i - 87];
      if (!row) return;
      for (const [j, [collar, arm, plate]] of chains.entries()) {
        const [upper, shell] = [arm, plate].map(turned);
        const axis = new T.Vector3(-row[0], row[1], 0);
        const angle = axis.length() * (j === 0 ? 1 : -1);
        const q = new T.Quaternion().setFromAxisAngle(axis.normalize(), angle);
        place(collar, q.multiply(turned(collar)));
        place(arm, upper);
        place(plate, shell);
      }
    },
  };
}

// A round two-handed haft has to pass between the fingers and the rims of both bracers.
// Preserve the head and the full length. Work in the grip's frame, including the imported scale.
export function hammerGrip(part) {
  tapered(
    part,
    0.62,
    (y) =>
      0.546 -
      0.134 * T.MathUtils.smoothstep(-y, 1.15, 1.73) -
      0.078 * (1 - T.MathUtils.smoothstep(Math.abs(y + 0.038), 0.033, 0.271)) +
      0.454 * T.MathUtils.smoothstep(y, 0.18, 0.62),
  );
}

// The hand and the flying spear share a waisted grip between the rings.
export function spearGrip(part) {
  tapered(part, 0.3, (y) => 0.582 + 0.418 * T.MathUtils.smoothstep(Math.abs(y + 0.05), 0.168, 0.35));
}

function tapered(part, end, width) {
  part.updateWorldMatrix(true, false);
  const { position, normal } = part.geometry.attributes;
  const from = part.matrixWorld;
  const to = from.clone().invert();
  const toNormal = new T.Matrix3().getNormalMatrix(from);
  const fromNormal = new T.Matrix3().getNormalMatrix(to);
  const v = new T.Vector3();
  const n = new T.Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i).applyMatrix4(from);
    if (v.y >= end) continue;
    const factor = width(v.y);
    if (factor === 1) continue;
    const slope = (width(v.y + 0.0005) - width(v.y - 0.0005)) * 1000;
    n.fromBufferAttribute(normal, i).applyNormalMatrix(toNormal);
    n.x /= factor;
    n.z /= factor;
    n.y -= slope * (v.x * n.x + v.z * n.z);
    n.applyNormalMatrix(fromNormal);
    v.set(v.x * factor, v.y, v.z * factor).applyMatrix4(to);
    position.setXYZ(i, v.x, v.y, v.z);
    normal.setXYZ(i, n.x, n.y, n.z);
  }
}
