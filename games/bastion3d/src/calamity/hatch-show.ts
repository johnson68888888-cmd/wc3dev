// The matriarch's hatch: the turf over her heaves and breathes in five petals while she feels for the way out, is flung
// open under her, lies about her like a flower while she rises, and falls shut once she has drawn her tail out.
import { dice } from '../fx/dice.ts';
import { camShake } from '../render/camera.ts';
import { groundY } from '../world/heights.ts';
import { type Brood, CLOD, FUME } from './brood.ts';
import { dress } from './jaws-show.ts';
import { broodAt } from './matriarch-birth.ts';
import { HATCH, NEST, nestAge, nestSpot } from './nest.ts';
import { PETALS } from './petals.ts';
import { spent } from './show-kit.ts';

const R = 8.2;
/** Seconds after the way is free: the petals fly open, and close. */
const [OPENS, OPEN] = [0.06, 0.36];
const [CLOSES, SHUT] = [5.6, 6.7];
const HEALED = 7.6;
/** Seconds of her groping round at which a scythe comes through, and from which side of the hatch. */
const STABS = [
  { at: 0.42, side: 2.7, ahead: 2.6 },
  { at: 1.02, side: -4.6, ahead: -1.4 },
  { at: 1.02, side: 4.6, ahead: -1.4 },
  { at: 1.82, side: -2.7, ahead: 2.6 },
];
const clip = (u: number) => Math.min(1, Math.max(0, u));
const soft = (u: number) => u * u * (3 - 2 * u);

/** 0..1: how far each petal is flung open `a` seconds after the way is free. */
function flung(k: number, a: number): number {
  const u = clip((a - OPENS - 0.03 * dice(k, 4)) / (OPEN - OPENS));
  const sway = u < 1 ? 0 : 0.1 * Math.exp(-(a - OPEN) * 5) * Math.sin((a - OPEN) * 17);
  return u ** 1.7 + sway;
}
function shape(s: Brood, now: number, a: number, force: number): number {
  const { petals } = s;
  const [x, z] = nestSpot(HATCH, 0);
  Object.assign(petals, { x, y: groundY(x, z) + 0.12, z, r: R, yaw: NEST.yaw });
  const out = NEST.state === 'out';
  const shut = out ? soft(clip((a - CLOSES) / (SHUT - CLOSES))) : 0;
  const t = broodAt(now);
  let jolt = 0;
  for (const p of STABS) jolt = Math.max(jolt, t > p.at ? Math.exp(-(t - p.at) * 5) : 0);
  for (let k = 0; k < PETALS; k++) {
    const f = petals.folds[k];
    // breath runs round the five of them; each stab from below throws them all up
    const breath = 0.5 + 0.5 * Math.sin(now * (1.7 + force) - k * 1.1);
    const heaved = force * (0.06 + 0.09 * breath + 0.15 * jolt * (0.6 + 0.6 * dice(k, Math.floor(now / 1.6))));
    const wide = out ? flung(k, a) : 0;
    const live = wide * 0.035 * Math.sin(now * 2.2 + k * 1.7);
    f.lift = (heaved * (1 - wide) + (2.42 + 0.22 * dice(k, 5)) * wide + live) * (1 - shut);
    f.bend = (0.1 * heaved + 0.5 * wide) * (1 - shut);
    f.long = 1 + 0.1 * wide * (1 - shut);
  }
  const wide = out ? flung(2, a) * (1 - shut) : 0;
  petals.y -= out ? 0.75 * clip((a - SHUT) / (HEALED - SHUT)) : 0.35 * (1 - clip(force * 3));
  petals.glow.value = 0.3 + 0.6 * wide + 0.5 * jolt * force;
  petals.shape();
  petals.mesh.visible = true;
  // while they lie shut only crumbs of the crust stand up out of the turf
  dress(s, clip(wide), 0.22 + 0.78 * clip(wide));
  s.throat(x, z, R, NEST.yaw);
  s.pitLife.value.set(
    clip(wide),
    clip(force * 1.3 + (out ? 1 : 0)),
    out ? 1 - clip((a - SHUT) / 0.9) : clip(force * 2),
    0.7,
  );
  s.pitBeat.value.set(1 + 5 * wide, 0, 0, 0);
  return jolt;
}
/** What a blade throws up as it comes through the turf. */
function stabbed(s: Brood, now: number, force: number): void {
  const t = broodAt(now);
  for (const [k, p] of STABS.entries()) {
    const b = t - p.at + 0.06;
    if (b <= 0 || b > 1.4) continue;
    camShake(0.03 * force * Math.exp(-b * 9));
    const [x, z] = nestSpot(HATCH + p.ahead, p.side);
    const seed = 500 + k * 60 + Math.floor((now - NEST.laid) / 3.2) * 13;
    s.hurl(x, z, 0.4, b, 7, 5 + 4 * force, 0.9, seed);
    for (let i = 0; i < 12; i++) {
      const r = (0.6 + 2.6 * dice(i, k)) * spent(b * 5);
      const turn = i * 2.4;
      const y = 0.6 + b * (1 + 2 * dice(i, 6));
      const [px, pz] = [x + Math.sin(turn) * r, z + Math.cos(turn) * r];
      s.dust(px, groundY(px, pz) + y, pz, 0.8 + b * 1.6, seed + i, 0.08 + b * 0.66, CLOD);
    }
  }
}
/** Hot breath out of the seams between the petals. */
function seep(s: Brood, now: number, force: number): void {
  for (let i = 0; i < 30; i++) {
    const u = (now * (0.4 + 0.3 * dice(i, 1)) + dice(i, 2)) % 1;
    const turn = NEST.yaw + ((i % PETALS) * 2 * Math.PI) / PETALS;
    const r = R * (0.15 + 0.8 * dice(i, 3));
    const [hx, hz] = nestSpot(HATCH, 0);
    const [x, z] = [hx + Math.sin(turn) * r, hz + Math.cos(turn) * r];
    s.dust(x, groundY(x, z) + 0.5 + u * 3.2 * force, z, 0.6 + u * 1.5, i, 0.35 + u * 0.63, i % 3 ? CLOD : FUME);
  }
}
/** Slime hangs from the open petals in strings and drips. */
function drip(s: Brood, now: number, a: number): void {
  if (a < 0.2 || a > CLOSES) return;
  for (let i = 0; i < 45; i++) {
    const u = (now * (0.7 + 0.4 * dice(i, 1)) + dice(i, 2)) % 1;
    const { p } = s.petals.spot(i % PETALS, (dice(i, 3) - 0.5) * 1.7, 0.3 + 0.65 * dice(i, 4), true);
    const y = p[1] - 0.2 - 6 * u * u;
    if (y > s.petals.y) s.gore.gob(p[0], y, p[2], 0, -12 * u, 0, 0.12 + 0.2 * dice(i, 5) ** 2, 0.9 - 0.5 * u);
  }
}
/** Earth she still carries falls off her as she rises. */
function poured(s: Brood, a: number): void {
  if (a < 0.25 || a > 2.6) return;
  const [hx, hz] = nestSpot(HATCH, 0);
  const high = 13 * clip((a - 0.2) / 1.6);
  for (let i = 0; i < 40; i++) {
    const u = (a * (1.1 + 0.6 * dice(i, 1)) + dice(i, 2)) % 1;
    const turn = i * 2.4;
    const r = 1.8 + 1.4 * u + dice(i, 3);
    const y = high * dice(i, 4) * (1 - u * u);
    s.dust(hx + Math.sin(turn) * r, groundY(hx, hz) + y, hz + Math.cos(turn) * r, 1 + 1.3 * u, i, 0.15 + 0.7 * u, CLOD);
  }
}
export function hatchShow(s: Brood, a: number, now: number, force: number): void {
  const out = NEST.state === 'out';
  if (out && a > HEALED) return;
  shape(s, now, out ? a : nestAge(now), force);
  if (!out && NEST.state !== 'off') stabbed(s, now, force);
  if (!out) seep(s, now, force);
  drip(s, now, out ? a : 0);
  if (out) poured(s, a);
  const shut = a - SHUT + 0.15;
  if (out && shut > 0 && shut < 0.9) {
    const [x, z] = nestSpot(HATCH, 0);
    camShake(0.03 * Math.exp(-shut * 8));
    for (let i = 0; i < 40; i++) {
      const turn = i * 2.4;
      const r = R * (0.4 + 0.6 * dice(i, 1)) + 3 * spent(shut * 4);
      const [px, pz] = [x + Math.sin(turn) * r, z + Math.cos(turn) * r];
      s.dust(px, groundY(px, pz) + 0.5 + shut, pz, 1.6 + shut * 2.2, i, 0.08 + shut, CLOD);
    }
  }
}
