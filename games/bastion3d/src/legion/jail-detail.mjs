// Horde combat • jail-detail
import * as T from 'three/webgpu';
import { groundY } from '../world/heights.ts';
import { ironLine, VENOM_GLOW } from './chains.mjs';
import { cellSkill } from './execution.mjs';
import { ease, ink, mixV, vector } from './geometry.mjs';
import { auraPoints, BILE, GOLD } from './oak-aura.mjs';
import { curve, fx, spray } from './oak-fx.mjs';
import { sideOf } from './plume.mjs';
import { noise } from './stage.mjs';

// Capture the finished blend, with spine turns, jump, and compression. Scrubbing must leave
// detached droplets, chain ends and rock chips at their original world-space release points.
let executionTrace;

function cacheExecution(root, clip, scale) {
  if (executionTrace) return;
  const mixer = new T.AnimationMixer(root);
  const action = mixer.clipAction(clip);
  const back = auraPoints({ id: 'F08' }, root);
  const joint = root.getObjectByName('Focus');
  const baked = { fist: [], boils: [] };
  action.play();
  const relative = (p) => root.worldToLocal(p).multiplyScalar(scale);
  for (let n = 0; n <= Math.round(clip.duration * 60); n++) {
    mixer.setTime(Math.min(n / 60, clip.duration - 0.00001));
    root.updateMatrixWorld(true);
    baked.fist.push(relative(joint ? joint.getWorldPosition(vector()) : back('Drip1')));
    if (n >= 248 && n <= 286) baked.boils.push(Array.from({ length: 6 }, (_, i) => relative(back(`Boil${i}`))));
  }
  mixer.stopAllAction();
  mixer.uncacheRoot(root);
  executionTrace = baked;
}

function jailPoint(local, t, boil = -1) {
  const points = boil < 0 ? executionTrace.fist : executionTrace.boils;
  const frame = Math.min(points.length - 1, Math.max(0, 60 * t - (boil < 0 ? 0 : 248)));
  const at = (i) => (boil < 0 ? points[i] : points[i][boil]);
  const p = mixV(at(Math.floor(frame)), at(Math.ceil(frame)), frame % 1);
  return local(p.x, p.y, p.z);
}

// Feed the chain through the fist. Existing links retain their pitch when another link appears.
function haulLinks(path, reach, seed, fade) {
  const pts = [path(reach)];
  const lengths = [0];
  let total = 0;
  for (let i = 1; i <= 18; i++) {
    const p = path(reach * (1 - i / 18));
    total += p.distanceTo(pts[i - 1]);
    pts.push(p);
    lengths.push(total);
  }
  if (total < 0.08) return;
  let j = 1;
  const n = Math.min(48, Math.ceil(total / 0.305));
  ironLine(
    (f) => {
      const d = Math.min(total, f * n * 0.305);
      while (j < 18 && lengths[j] < d) j++;
      return mixV(pts[j - 1], pts[j], (d - lengths[j - 1]) / Math.max(0.00001, lengths[j] - lengths[j - 1]));
    },
    n,
    seed,
    fade,
  );
}

function tornIron(p, fw, i, time) {
  if (time < 0 || time > 0.68) return;
  const side = sideOf(fw);
  for (let k = 0; k < 2; k++) {
    const seed = i * 11 + k + 63;
    const h = 0.57 + noise(seed);
    const duration = 0.39 + 0.14 * noise(seed + 8);
    const u = Math.min(1, time / duration);
    const v = (time - duration) / 0.151;
    const q = p
      .clone()
      .addScaledVector(fw, (-0.94 - 0.63 * noise(seed + 1)) * u)
      .addScaledVector(side, (k ? 1 : -1) * h * u);
    const ground = groundY(q.x, q.z) + 0.09;
    q.y = (1 - u) * p.y + u * ground + 4 * h * u * (1 - u) + (v > 0 && v < 1 ? 0.52 * v * (1 - v) : 0);
    const size = 1 - ease((time - 0.49) / 0.19);
    if (size > 0.02)
      ironLine(
        (f) => {
          const b = (f - 0.5) * 0.54 * size;
          return q
            .clone()
            .addScaledVector(fw, b * Math.cos(u * 8))
            .addScaledVector(side, b * Math.sin(u * 8))
            .add(vector(0, b * 0.72 * Math.sin(12 * u), 0));
        },
        2,
        seed + time * 8,
        size,
      );
    if (v >= 0 && v < 1) spray(q, v, fw, 0.61, GOLD, seed, 'hot', 5);
  }
}

function prisonKick(pit, age, fw, solo) {
  if (age < 0 || age > 1.41) return;
  const qty = solo ? 17 : 9;
  for (let j = 0; j < qty; j++) {
    const a = 2.399 * j + 0.57 * noise(j + 81);
    const power = noise(j + 41);
    const r = 1.31 + 1.85 * power;
    const v = vector(Math.sin(a), 0, Math.cos(a));
    const out = age - 0.024 - 0.043 * r - 0.023 * noise(j + 7);
    if (out < 0) continue;
    const up = ease(out / 0.098);
    const settle = ease((out - 0.14) / 0.39);
    const sink = ease((out - 0.68) / 0.58);
    const q = pit.clone().addScaledVector(v, r * (0.84 + 0.16 * up));
    const h = (0.55 + 1.81 * power * power) * up * (1 - 0.66 * settle) * (1 - sink);
    q.y = groundY(q.x, q.z);
    const w = (0.53 + 0.41 * noise(j + 43)) * (1 - sink);
    fx.props.basalt.push(
      q.x,
      q.y - 0.24 - 0.26 * sink,
      q.z,
      w,
      0.22 + h,
      w * 0.78,
      a,
      0.32 + 0.53 * up + 0.21 * settle,
      0.24 * Math.sin(j),
      0.91 * up * (1 - settle),
    );
    if (out < 0.53) {
      const b = q.clone().addScaledVector(v, out * (2.2 + 1.51 * power));
      b.y += 0.19 + out * 0.82;
      fx.dust(b, 0.89 + out * 2.64, j + 12, out / 0.53, [0.25, 0.139, 0.084]);
    }
    if (out < 0.22 && j % 2 === 0)
      fx.streak(q.clone().add(vector(0, 0.16, 0)), v, 0.96, 0.075, out / 0.22, GOLD, j + 16);
  }
  // A second, much smaller fall of clods when the hand tears free.
  kickDust(solo, age, pit, fw);
}

function kickDust(solo, age, pit, fw) {
  for (let j = 0; j < (solo ? 13 : 6); j++) {
    const start = 0.52 + 0.19 * noise(j + 9);
    const u = age - start;
    if (u < 0 || u > 0.62) continue;
    const a = 2.399 * j;
    const p = pit.clone().addScaledVector(fw, -0.52);
    p.x += Math.sin(a) * 0.54;
    p.z += Math.cos(a) * 0.54;
    fx.toss(p, j, 58, u, 0.72 + noise(j + 46), 0.58 + 0.44 * noise(j + 5), 0.18 * (1 - ease((u - 0.37) / 0.21)), 0.68);
    if (u < 0.25) fx.dust(p, 0.51 + u, j + 46, u / 0.25, [0.122, 0.085, 0.047]);
  }
}

function stringyBile(local, pit, t) {
  const age = t - cellSkill.finish;
  if (age < 0.49 || age > 1.24) return;
  for (let i = 0; i < 5; i++) {
    const span = 0.3 + noise(i + 63) * 0.25;
    const u = (age - 0.49) / span;
    if (u >= 1.46) continue;
    const base = pit.clone().add(vector(0.41 * Math.sin(i * 2.4), 0.05, 0.46 * Math.cos(i * 2.4)));
    const v = jailPoint(local, cellSkill.finish + 0.49 + Math.min(u, 1) * span);
    v.x += 0.26 * Math.sin(i * 2.4);
    v.z += 0.26 * Math.cos(i * 2.4);
    const path = (f) => {
      const q = mixV(base, v, f);
      q.y -= 0.22 * Math.sin(f * Math.PI) * Math.min(1, u);
      return q;
    };
    if (u < 1) {
      const size = (0.067 - 0.048 * u) * ease(u / 0.2);
      curve(path, 0, 1, 7, size, ink(VENOM_GLOW, 0.48), 0, 0.14);
      fx.drop(path(0.57), size * 1.61, 0.39, BILE);
    } else {
      const k = (u - 1) / 0.46;
      const q = path(0.57 * (1 - k * k));
      q.y = Math.max(base.y, q.y);
      fx.drop(q, 0.079 * (1 - k), 0.39, BILE);
    }
  }
}

export { cacheExecution, haulLinks, jailPoint, prisonKick, stringyBile, tornIron };
