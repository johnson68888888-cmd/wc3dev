// Which bones carry each place of the executioner's plate: his arms are spread in the art, so they part by width.
import { Vector3 } from 'three';

const { min, max, abs } = Math;
const smooth = (a, b, x) => {
  const u = min(1, max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
const offLine = (p, a, b) => {
  const d = b.clone().sub(a);
  const u = min(1, max(0, p.clone().sub(a).dot(d) / d.lengthSq()));
  return p.distanceTo(d.multiplyScalar(u).add(a));
};
function armShares(man, p, s) {
  const [shoulder, elbow] = [new Vector3(...man.shoulder), new Vector3(...man.elbow)];
  const off = offLine(p, shoulder, elbow);
  if (p.z < 0.232 && (off > 0.043 || p.z < 0.12)) {
    const w = smooth(0.085, 0.125, p.z) * smooth(0.2, 0.24, p.y);
    return { Chest: 1 - w, [`Cap${s}`]: w };
  }
  const [up, fore, hand] = [
    smooth(0.105, 0.14, p.z),
    smooth(elbow.z - 0.014, elbow.z + 0.01, p.z),
    smooth(man.wrist[2] - 0.006, man.wrist[2] + 0.01, p.z),
  ];
  return {
    Chest: 1 - up,
    [`Upper${s}`]: up * (1 - fore),
    [`Fore${s}`]: up * fore * (1 - hand),
    [`Hand${s}`]: hand,
  };
}
function legShares(man, p, s) {
  if (p.y < -0.435) return { [`Foot${s}`]: 1 };
  const [knee, ankle] = [man.knee[1], man.ankle[1]];
  const [h, k, f] = [
    smooth(-0.09, -0.03, p.y),
    smooth(knee + 0.03, knee - 0.03, p.y),
    smooth(ankle + 0.015, ankle - 0.012, p.y),
  ];
  return { Hips: h, [`Thigh${s}`]: (1 - h) * (1 - k), [`Shin${s}`]: (1 - h) * k * (1 - f), [`Foot${s}`]: k * f };
}
export function plateShares(man, at) {
  const s = at.z >= 0 ? 'R' : 'L';
  const p = new Vector3(at.x, at.y, abs(at.z));
  if (p.z > 0.085 && p.y > 0.2) return armShares(man, p, s);
  const cloth = p.y < 0.1 && p.y > -0.16 && p.z < 0.045;
  if (cloth && p.x > 0.062) {
    const w = smooth(0.1, 0.02, p.y);
    return { Hips: 1 - w, Lap: w };
  }
  if (cloth && p.x < -0.078) {
    const w = smooth(0.1, 0.04, p.y);
    return { Hips: 1 - w, TailA: w };
  }
  const leg = offLine(p, new Vector3(...man.thigh), new Vector3(...man.knee)) < 0.056;
  if (p.y < -0.075 || (p.y < 0 && leg)) return legShares(man, p, s);
  if (p.y < 0.1) {
    // the skirt of plates gives way a little to the leg under it
    const w = 0.55 * smooth(0.06, -0.07, p.y) * smooth(0.02, 0.06, p.z);
    return { Hips: 1 - w, [`Thigh${s}`]: w };
  }
  const neck = smooth(man.head[1] - 0.015, man.head[1] + 0.012, p.y) * smooth(0.075, 0.055, p.z);
  const [c, w] = [smooth(0.13, 0.18, p.y), smooth(0.08, 0.12, p.y)];
  return { Head: neck, Chest: (1 - neck) * c, Waist: (1 - c) * w, Hips: (1 - c) * (1 - w) };
}
