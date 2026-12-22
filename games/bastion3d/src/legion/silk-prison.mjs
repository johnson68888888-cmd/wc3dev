// Horde combat • silk-prison

import * as T from 'three/webgpu';
import { silkAxis, silkVeil } from '../render/time-grade.ts';
import { groundY } from '../world/heights.ts';
import { SILK } from './boss-effects.mjs';
import { bell, ease, localSample, mixV, vector } from './geometry.mjs';
import { auraPoints } from './oak-aura.mjs';
import { fx, halo, spray } from './oak-fx.mjs';
import { sideOf } from './plume.mjs';
import { cutAcross, sever, suspendPrey, tearSilk } from './silk-rupture.mjs';
import { ichor, initSilk, silkPool, spun, stainAt, threadPath, vein } from './silk-surface.mjs';
import { active, bossBook, noise, sat } from './stage.mjs';

// Cast from the two rigged wrists. Web feet remain fixed in the terrain after contact.
function matriarchPull(actor, t) {
  const s = bossBook.F04.R;
  const age = t - s.snap;
  const spread =
    0.14 * bell(t, s.tighten - 0.21, s.tighten, s.tighten + 0.064, s.tighten + 0.39) +
    0.62 * bell(age, -0.18, 0, 0.15, 0.67);
  if (!spread) return;
  actor.silkBones ??= [-1, 1].map((sign) => [actor.root.getObjectByName(`SilkArm${sign}`), new T.Quaternion(), sign]);
  const joints = actor.silkBones;
  actor.armTwist = joints;
  for (const [arm, base, sign] of joints) {
    base.copy(arm.quaternion);
    arm.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(vector(0, 1, 0), -sign * spread));
  }
}

function drawPrison(a, root, t, drill) {
  const s = { ...bossBook.F04.R, range: a.shotDistance ?? bossBook.F04.R.range };
  const age = t - s.snap;
  if (t > s.seconds) return;
  initSilk();
  const floor = (x, z) => {
    const v = local(x, 0, z);
    v.y = groundY(v.x, v.z) + 0.068;
    return v;
  };
  const local = localSample(a, root);
  const p = floor(s.range, 0);
  const fw = vector(Math.sin(a.turn), 0, Math.cos(a.turn));
  const solo = active.length === 1;
  const side = sideOf(fw);
  const P = auraPoints(a, root);
  const hands = ['FocusR', 'FocusL'].map((k) => root.getObjectByName(k).getWorldPosition(vector()));
  const pull = bell(age, -0.24, -0.047, 0.015, 0.24);
  const pulse = bell(t, s.tighten - 0.24, s.tighten, s.tighten + 0.08, s.tighten + 0.36);
  const squeeze = 0.38 * pulse + pull;
  const c = { a, s, p, solo, P, hands, fw, side, floor, t, age, squeeze, drill };
  silkAxis.value.set(a.x, a.z, p.x, p.z);
  silkVeil.value.set(
    0.93 * bell(t, 0.06, 1.35, 4.78, 5.93) * (1 - 0.65 * bell(age, -0.018, 0.027, 0.05, 0.22)),
    6.26 + ease(t / 1.5) * 1.88,
    t * 0.77,
    0,
  );
  stainAt(p, t, age);
  motherCharge(c);
  weaveCage(c);
  suspendPrey(c);
  if (age >= -0.15) cutAcross(c);
  if (age >= 0) tearSilk(c);
  silkPool.end();
}

function motherCharge(c) {
  const { t, P, hands, s, side } = c;
  const load = bell(t, 0.07, 0.96, s.snap, s.snap + 0.34);
  if (load < 0.01) return;
  const k = load * (0.71 + 0.28 * Math.sin(t * 12) + 0.85 * c.squeeze);
  const chest = P('Core');
  const sac = P('Sac');
  fx.light(chest, 0xff1233, 11 * k, 5.31);
  halo(sac, 1.28, ichor, k * 1.6);
  for (let j = 0; j < 2; j++) {
    const a = hands[j];
    const h = P(`Crown${j + 1}`);
    halo(h, 0.46, ichor, 2.38 * k);
    halo(a, 0.86, ichor, 1.33 * load);
    const src = P(`Seam${j + 1}`);
    for (let n = 0; n < 3; n++) {
      const path = (f) => {
        const q = mixV(src, a, f);
        const u = Math.sin(Math.PI * f);
        q.y -= u * (0.48 + 0.105 * n) * (1 - 0.81 * c.squeeze);
        return q.addScaledVector(side, u * (j ? 1 : -1) * (0.56 + 0.23 * Math.sin(5 * f + n + 4 * t)));
      };
      threadPath(path, 0.046, n ? vein : ichor, load * 0.77, n);
      fx.spark(path((t * 1.64 + 0.33 * n) % 1), 0.138, k * 1.45, SILK);
    }
  }
}

function weaveCage(c) {
  const { t, p, age, s, squeeze, solo, side, fw, hands } = c;
  if (t < s.release || age > 0.92) return;
  const count = solo ? 17 : 11;
  const arms = [];
  const reaches = [];
  const crown = p.clone();
  c.arms = arms;
  const arch = ease((t - s.release - 0.33) / (s.catchAt - s.release - 0.33));
  const tension = bell(t, s.catchAt - 0.21, s.catchAt + 0.6, s.snap, s.snap + 0.31);
  crown.y += 0.13 + arch * (5.38 + 0.69 * tension + 0.38 * squeeze + 0.084 * Math.sin(7 * t));
  crown.addScaledVector(fw, -0.59 * squeeze);
  cagePillars(count, fw, side, p, s, hands, crown, arch, squeeze, t, arms, reaches, c);
  if (arch < 0.15 || age > 0.54) return;
  cageStrands(count, arch, reaches, arms, squeeze, c, age, t);
  if (age < 0) halo(crown, 1.11, ichor, 0.83 + 1.34 * squeeze);
}

function cagePillars(count, fw, side, p, s, hands, crown, arch, squeeze, t, arms, reaches, c) {
  for (let i = 0; i < count; i++) {
    const a = ((i + 0.63 * noise(i + 91)) * 2 * Math.PI) / count;
    const dir = fw.clone().multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a));
    const anchor = p.clone().addScaledVector(dir, s.r * (0.99 + 0.028 * noise(i + 18)));
    anchor.y = groundY(anchor.x, anchor.z) + 0.056;
    const cast = s.release + 0.41 * noise(i + 48);
    const land = cast + 0.32 + 0.13 * noise(i + 23);
    const hand = hands[Math.sin(a) > 0 ? 1 : 0];
    const bow = (f) => {
      const q = mixV(anchor, crown, f);
      const u = Math.sin(Math.PI * f);
      q.y += arch * u * (0.32 + 0.88 * noise(i));
      q.addScaledVector(
        side,
        arch * u * (1 - squeeze) * (0.42 * Math.sin(a * 3 + f * 5) + 0.061 * Math.sin(t * 13 + f * 11)),
      );
      return q.addScaledVector(dir, u * arch * (0.81 + 0.55 * noise(i + 10) - 1.31 * squeeze));
    };
    arms.push(bow);
    const reach = ease((t - land) / (s.catchAt - land));
    reaches.push(reach);
    if (t > cast) launchCord(c, hand, anchor, cast, land, i, bow);
    if (reach > 0.01) sever(c, (f) => bow(f * reach), 0.071 + 0.058 * squeeze, i % 3 ? vein : ichor, i, 17);
  }
}

function cageStrands(count, arch, reaches, arms, squeeze, c, age, t) {
  for (let j = 1; j <= 6; j++)
    for (let i = 0; i < count; i++) {
      const h = j / 7 + 0.082 * Math.sin(i * 4 + 2 * j);
      const k = j / 7 + 0.082 * Math.sin(((i + 1) % count) * 4 + 2 * j);
      const u = ease((arch - h * 0.73) / 0.22) * ease(Math.min(reaches[i] - h, reaches[(i + 1) % count] - k) / 0.056);
      if (u < 0.01) continue;
      const a = arms[i](h);
      const b = arms[(i + 1) % count](k);
      const line = (f) => {
        const v = mixV(a, b, f * u);
        v.y -= Math.sin(Math.PI * f * u) * (0.07 + 0.27 * noise(i + j)) * (1 - squeeze);
        return v;
      };
      crossSilk(c, line, squeeze, j, i, arms, count, reaches, k, a, u);
      silkBarb(i, age, j, t, a);
      if (j === 3 && age < 0) fx.spark(a, 0.088 + 0.11 * squeeze, 0.91 + squeeze, ichor);
    }
}

function crossSilk(c, line, squeeze, j, i, arms, count, reaches, k, a, u) {
  sever(c, line, 0.046 + 0.027 * squeeze, j % 3 ? vein : spun, j * 17 + i, 5);
  if ((i + j) % 3 === 0 && j > 1) {
    const other = arms[(i + 2) % count](Math.min(reaches[(i + 2) % count], k - 0.17));
    sever(c, (f) => mixV(a, other, f * u), 0.038, vein, 202 + i * 7 + j, 5);
  }
}

function silkBarb(i, age, j, t, a) {
  if (i % 2 && age < 0 && j === 5) {
    const drip = (t * 1.3 + noise(i + 22)) % 1;
    const tip = a.clone();
    tip.y -= (0.34 + 0.91 * noise(i)) * drip * drip;
    threadPath((f) => mixV(a, tip, f), 0.043, vein, 1 - drip ** 4, j, 3);
    fx.spark(tip, 0.103, 1.04, ichor);
  }
}

function launchCord(c, hand, anchor, cast, land, i, bow) {
  const { t, age, squeeze, side, s } = c;
  const fly = sat((t - cast) / (land - cast));
  const contact = t - land;
  const master = i % 4 === 0;
  const reel = master ? ease(contact / 0.94) : 0;
  const end = bow(0.89 * Math.min(reel, ease(contact / (s.catchAt - land))));
  const path = (f) => {
    const u = f * fly;
    const v = mixV(hand, end, u);
    const h = Math.sin(Math.PI * u);
    v.y += h * ((1 - fly) * 1.37 - (0.39 + 0.37 * noise(i)) * (1 - squeeze));
    return v.addScaledVector(side, h * Math.sin(9 * u + 13 * t + i) * 0.071 * (1 - squeeze));
  };
  const life = master ? 1 : 1 - ease((contact - 0.07) / 0.44);
  litCord(life, c, path, master, i, age, fly, t);
  if (contact >= 0 && contact < 0.68) {
    fx.toss(anchor, i, 21, contact, 1.04, 0.94, 0.135, 0.31);
    spray(anchor, contact / 0.45, c.fw, 1.46, ichor, 66 + i, 'blood', 7);
    halo(anchor, 0.84, ichor, 2.12 * Math.exp(-contact * 10));
  }
}

export { drawPrison, matriarchPull };

function litCord(life, c, path, master, i, age, fly, t) {
  if (life > 0) {
    sever(c, path, master ? 0.118 : 0.073, master ? ichor : spun, 71 + i, 17, life);
    if (age < 0) fx.spark(path(fly < 1 ? 1 : (t * 1.85 + noise(i)) % 1), master ? 0.22 : 0.14, 1.42 * life, SILK);
  }
}
