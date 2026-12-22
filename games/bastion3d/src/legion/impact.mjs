// Generate shock fronts, hot fragments and venom at melee impact.
import { fault } from './fracture.mjs';
import { ease, ink, vector } from './geometry.mjs';
import { debris, fx, halo, ribbon, spray } from './oak-fx.mjs';
import { tongue } from './plume.mjs';
import { noise } from './stage.mjs';

function makeImpact(t, duration, tip, atFloor, intensity, id, color, shine, wet, solo, forward, side, venom) {
  return (tag, hit, r, ground, kind) => {
    const age = (t - hit) * duration;
    if (age < 0) return;
    const p = tip(tag, hit);
    if (ground) atFloor(p);
    const g =
      Math.exp(-age * 8.5) * (1 - ease((age - 0.1) / 0.2)) * intensity * (id === 'S04' || id === 'E04' ? 0.5 : 1);
    halo(p, r, color, g * 2.41);
    shine(p, g * 11, r);
    if (ground) {
      groundImpact(t, p, r, age, wet, id, color, solo, atFloor, forward, side, venom);
    }
    spray(p, age / 0.473, forward, r * 1.48, color, 10, kind, ground ? 47 : 23);
    if (ground || kind === 'hot') spray(p, age / 0.337, forward, r * 1.62, color, 39, 'spark', 34);
  };
}

function groundImpact(t, p, r, age, wet, id, color, solo, atFloor, forward, side, venom) {
  const left = ease((1 - t) / 0.165);
  fx.ground.strike(p.x, p.z, r * 0.78, 0.55, left);
  debris(p, r, age, 15, wet ? 0.51 : 0.13);
  if (id === 'F02') {
    sunScars(p, age, r, color, solo);
  }
  if (id === 'E02') {
    // The axe splits the ground away from its bearer; splinters and fire follow the split.
    guardScars(age, atFloor, p, forward, r, side, color);
  }
  if (id === 'U01')
    for (let i = 0; i < 9; i++)
      fx.toss(p, i, 55, age, r * 1.21, r * 0.87, r * 0.217 * ease((1 - t) / 0.145), 0.036, fx.props.bark);
  if (wet) venom(p, age, r * 1.09, left);
}

function sunScars(p, age, r, color, solo) {
  fault(p, age, r * 1.42, color, 3);
  for (let i = 0; i < (solo ? 7 : 3); i++) {
    const b = (age - 0.012 * i) / (0.42 + 0.05 * i);
    if (b > 0 && b < 1)
      tongue(
        p.clone().add(vector(Math.sin(i * 2.4) * r * 0.2, 0, Math.cos(i * 2.4) * r * 0.2)),
        r * (1.02 - 0.07 * i),
        r * 0.42,
        b,
        i * 1.9 + 31,
        ink(color, 1.25),
        vector(Math.sin(i * 2.4) * 0.34, 0, Math.cos(i * 2.4) * 0.34),
      );
  }
}

function guardScars(age, atFloor, p, forward, r, side, color) {
  for (let i = 0; i < 8; i++) {
    const f = age - i * 0.026;
    const q = atFloor(
      p
        .clone()
        .addScaledVector(forward, i * r * 0.2)
        .addScaledVector(side, r * 0.11 * Math.sin(i * 2.399)),
    );
    if (f < 0) continue;
    if (f < 0.72) {
      const from = atFloor(
        p
          .clone()
          .addScaledVector(forward, (i - 1) * r * 0.2)
          .addScaledVector(side, i ? r * 0.11 * Math.sin((i - 1) * 2.399) : 0),
      );
      ribbon(
        from,
        q,
        r * 0.085 * (1 - i * 0.09),
        ink([1, 0.33 - 0.02 * i, 0.05], 1.7 * (1 - ease(f / 0.72))),
        0.02,
        0.02,
      );
    }
    if (f < 0.44)
      tongue(
        q,
        r * (0.62 - 0.045 * i) * (0.7 + 0.5 * noise(i + 3)),
        r * 0.24,
        f / 0.44,
        i * 2.9 + 1,
        ink(color, 1.05),
        forward.clone().multiplyScalar(0.4),
      );
    if (i % 2 === 0) fx.toss(q, i, 57, f, r * 0.62, r * 0.4, r * 0.17 * (1 - ease((f - 0.7) / 0.5)), 0);
  }
}

function makeVenom(shine, solo, color, id) {
  return (p, age, r, fade) => {
    fx.ground.strike(p.x, p.z, r * 0.93, 0.36, fade);
    shine(p, fade * 1.294, r);
    const u = ease(age / 0.29);
    fx.props.venom.push(
      p.x,
      p.y - 0.025,
      p.z,
      r * u * 1.32 * fade,
      r * 0.865 * u * fade,
      r * u * 1.4 * fade,
      1.413,
      0,
      0,
      0.95,
    );
    for (let i = 0; i < (solo ? 12 : 5); i++) {
      const a = i * 2.399;
      const rho = r * (0.32 + noise(5 + i) * 0.68) * u;
      const q = p.clone().add(vector(Math.cos(a) * rho, 0, Math.sin(a) * rho));
      const v = (noise(i + 3) + age * 1.46) % 1;
      q.y += r * v * 0.59;
      fx.vapour(q, r * (0.17 + 0.37 * v) * fade, i + 4, v, [0.234, 0.357, 0.055]);
      fx.spark(q, r * 0.143, Math.sin(v * Math.PI) * fade * 1.28, color);
      if (id === 'F08') fx.drop(q, r * 0.044, v, [0.285, 0.42, 0.009]);
      if (i % 2 === 0) fx.toss(p, i, 91, age, r * 1.07, r * 0.55, r * 0.124 * fade, 0.96, fx.props.gob);
    }
  };
}

export { makeImpact, makeVenom };
