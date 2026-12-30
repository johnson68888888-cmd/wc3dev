// Where a foot, the hips and an arm are at every moment of a walk, in lengths of the leg. No bones here: one clock for
// everybody on two legs, from a stroll to a run.
const TAU = 2 * Math.PI;
const DEG = Math.PI / 180;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const fract = (v) => ((v % 1) + 1) % 1;

/**
 * The step that belongs to a pace. `pace` is the speed over the square root of 9.8 times the leg: 0.4 strolls, 0.7
 * strides out, over 1 runs. `span` is the way of one round, 1.7 legs in a stroll of people and 2 as they stride out.
 * `plant` is the share of it a foot bears the body.
 */
export function tempo(pace, { long = 1, bear = 0 } = {}) {
  const span = clamp(1.15 + 1.25 * pace, 1.3, 3.2) * long;
  const plant = clamp(0.64 - 0.16 * smooth(0.55, 1.15, pace) - 0.1 * smooth(1.1, 1.8, pace) + bear, 0.34, 0.72);
  // No leg reaches further than this before and behind the hips together.
  return { span, plant: Math.min(plant, 1.08 / span), run: smooth(0.85, 1.35, pace) };
}

/** Between two places with the speeds there, over one unit of time. */
function glide(p, v, q, w, t) {
  const [a, b] = [t * t, t * t * t];
  return (2 * b - 3 * a + 1) * p + (b - 2 * a + t) * v + (3 * a - 2 * b) * q + (b - a) * w;
}

/** The turn of the sole in radians, toes up is more: heel first, flat, up over the ball, and through the air. */
function sole(u, plant, how) {
  if (u < plant) {
    const s = u / plant;
    return DEG * (how.heel * (1 - smooth(0, 0.2, s)) - how.toe * smooth(how.leave, 1.02, s) ** 1.25);
  }
  const w = (u - plant) / (1 - plant);
  const off = -how.toe * (1 + 0.35 * Math.sin(Math.PI * clamp(w / 0.4, 0, 1))) * (1 - smooth(0.1, 0.68, w));
  return DEG * (off + how.heel * smooth(0.6, 1, w));
}

/** The place of the ankle over the ground when the sole turns about its heel or its ball. */
function stand(ahead, tilt, { ankle, ball, heel }) {
  const pivot = tilt > 0 ? -heel : ball;
  const [z, y] = [-pivot, ankle];
  return [ahead + pivot + z * Math.cos(tilt) - y * Math.sin(tilt), y * Math.cos(tilt) + z * Math.sin(tilt)];
}

/**
 * One foot at share `u` of its own round, which begins as it lands: ankle ahead of the hips, ankle over the ground, the
 * tilt of the sole. `foot` holds the height of the ankle and the way from it to ball and heel, in legs.
 */
export function step(u, { span, plant, run }, foot, how) {
  const at = fract(u);
  const reach = span * plant;
  const front = reach * (0.5 - how.trail);
  const tilt = sole(at, plant, how);
  if (at < plant) return [...stand(front - span * at, tilt, foot), tilt];
  const w = (at - plant) / (1 - plant);
  const air = span * (1 - plant);
  const [z0, y0] = stand(front - reach, sole(plant - 1e-6, plant, how), foot);
  const [z1, y1] = stand(front, how.heel * DEG, foot);
  const z = glide(z0, -0.35 * air, z1, -0.5 * air, w);
  const lift = how.lift * (1 + 1.6 * run) * Math.sin(Math.PI * w ** 0.82) ** 2;
  return [z, glide(y0, 0.12, y1, -0.05, w) + lift, tilt];
}

/** Harmonic of the round counted from the landing of the left foot: 1 as the left leg is furthest ahead. */
export const swing = (t, late = 0) => Math.cos(TAU * (t - late));
/** 1 as the left leg bears the body in the middle of its stand, -1 for the right one. */
export const burden = (t, plant) => Math.cos(TAU * (t - plant / 2));
export { clamp, DEG, fract, TAU };
