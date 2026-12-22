// Aim ranged projectiles and sample their flight and impact clocks.
import { shotBurst } from './burst.mjs';
import { bell, ink, mixV, vector } from './geometry.mjs';
import { shotFlight } from './missiles.mjs';
import { curve, fx } from './oak-fx.mjs';
import ranks from './ranks.json';
import { noise } from './stage.mjs';

function rangedCast(ctx) {
  const { id, a, t, cast, duration, tip, intensity, atFloor, local, warm, shine, side, solo, color } = ctx;
  const spider = id === 'F04';
  const gas = id === 'U02';
  const wail = id === 'E06';
  const ghost = id === 'U06';
  const stitch = id === 'U05';
  const { release, r, target, dt, age } = shotTarget(
    spider,
    cast,
    a,
    id,
    t,
    duration,
    gas,
    wail,
    intensity,
    atFloor,
    local,
  );
  const charge = bell(t, 0.044, release - 0.03, release, release + 0.064);
  const { start, origin } = chargeShot(tip, release, warm, charge, spider, r, shine, cast);
  chargeFocus(stitch, cast, t, release, tip, shotKnot(t, side), start, solo, color, charge, ghost);
  const curveAt = arcFlight(spider, tip, release, origin, target, gas, cast, ghost, stitch, side);
  const shot = { ...ctx, spider, gas, wail, ghost, stitch, r, target, dt, age, start, origin, curveAt };
  shotFlight(shot);
  shotBurst(shot);
}

function shotKnot(t, side) {
  return (p, q, u, k) => {
    const a = mixV(p, q, u);
    const s = Math.sin(Math.PI * u);
    a.y += s * (0.41 * Math.sin(k + t * 2.5) - 0.12);
    return a.addScaledVector(side, 0.23 * s * Math.cos(k + t * 2.5));
  };
}

function shotTarget(spider, cast, a, id, t, duration, gas, wail, intensity, atFloor, local) {
  const { hit, range, release, dt } = shotTiming(spider, cast, a, id, t);
  const age = (t - hit) * duration;
  const r = (spider ? 2.52 : gas ? 1.48 : wail ? 1.76 : 1.37) * intensity;
  const target = atFloor(local(range, 0.07, 0));
  if (!gas && !spider) target.y += wail ? 1.07 : 0.88;
  return { release, r, target, dt, age };
}

function shotTiming(spider, cast, a, id, t) {
  const release = spider ? (cast ? 0.465 : 0.38) : 0.383;
  const hit = spider && cast ? 0.742 : 0.703;
  const range = a.shotDistance ?? (spider ? 10.5 : ranks[id].range);
  const dt = (t - release) / (hit - release);
  return { hit, range, release, dt };
}

function chargeShot(tip, release, warm, charge, spider, r, shine, cast) {
  const start = tip('Focus');
  const origin = tip('Focus', release);
  warm(start, charge * (spider ? 0.62 : 1.11), r * (spider ? 0.52 : 0.86));
  shine(start, charge * (spider ? 1.5 : 3.2), r * (spider ? 0.6 : 0.8));
  if (spider && cast) warm(tip('FocusR'), charge * 0.62, r * 0.46, [1, 0.254, 0.21]);
  return { start, origin };
}

function chargeFocus(stitch, cast, t, release, tip, knot, start, solo, color, charge, ghost) {
  if (stitch && cast && t < release + 0.06) {
    for (const [j, name] of ['L0Wrist', 'L1Wrist', 'L2Wrist', 'R2Wrist', 'R0Wrist'].entries()) {
      const p = tip(name);
      curve((u) => knot(p, start, u, j * 4), 0, 1, solo ? 8 : 2, 0.031, ink(color, 0.749 * charge), 0, 0.4);
      fx.spark(p, 0.16, charge * 1.23, color);
    }
  }
  if (ghost && cast) {
    ghostCharge(tip, t, charge, color);
  }
}

function ghostCharge(tip, t, charge, color) {
  for (let j = 0; j < 2; j++) {
    const p = tip(j ? 'LWrist' : 'RWrist');
    for (let i = 0; i < 14; i++) {
      const k = (noise(i + j * 37) + t * 3.1) % 1;
      const q = p.clone().add(vector(0.23 * Math.sin(i + t * 8), k * 0.47, 0.28 * Math.cos(i + t * 8)));
      fx.vapour(q, 0.45 * charge, i, k, [0.12, 0.414, 0.387]);
      fx.spark(q, 0.096, charge, color);
    }
  }
}

function arcFlight(spider, tip, release, origin, target, gas, cast, ghost, stitch, side) {
  return (f, k = 0) => {
    const src = spider && k ? tip('FocusR', release) : origin;
    const p = mixV(src, target, f);
    const lift = Math.sin(Math.PI * f);
    arcLift(p, lift, gas, cast, spider, ghost, f);
    arcDrift(ghost, stitch, spider, p, side, lift, k, f);
    return p;
  };
}

function arcLift(p, lift, gas, cast, spider, ghost, f) {
  p.y += lift * (gas ? (cast ? 2.77 : 1.56) : spider ? 0.394 : ghost ? 0.83 * Math.sin(f * 5) : 0.071);
}

function arcDrift(ghost, stitch, spider, p, side, lift, k, f) {
  if (ghost || stitch || spider)
    p.addScaledVector(side, lift * (spider ? (k ? -0.64 : 0.64) : ghost ? 0.5 * Math.sin(f * 6 + k) : 0.074 * k));
}

export { rangedCast };
