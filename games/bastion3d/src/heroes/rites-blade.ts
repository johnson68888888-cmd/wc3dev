// The blademaster: cuts of living flame that set the ground alight, and wind that breaks from where he stood.
import * as T from 'three/webgpu';
import { between } from '../data/cast-beat.ts';
import { dice } from '../fx/cards.ts';
import { throwRock, throwSparks } from '../fx/thrown.ts';
import { crossed, DUST, EDGE, flat, type HeroStage, type Rite } from './hero-stage.ts';

const from = new T.Vector3();
const way = new T.Vector3();

/** One great cut down the lane with a thinner echo, a burning furrow, and a cross-cut where he stops. */
export function drawDash(s: HeroStage, c: Rite): void {
  const sin = Math.sin(c.yaw);
  const cos = Math.cos(c.yaw);
  if (crossed(c, 0))
    for (let d = 0; d < c.r; d += 0.35)
      s.mark(0.16 * Math.sin(d * 1.9), d, 0, 0.4 + 0.2 * dice(Math.round(d * 9), c.seed), 1, 0);
  way.set(sin, 0, cos);
  for (const [side, wide, late] of [
    [1, 1.7, 0],
    [-1, 0.9, 0.05],
  ]) {
    const p = s.at(0, -0.4);
    from.set(p.x, p.y + 0.55, p.z);
    flat.set(cos * side, 0.75, -sin * side);
    s.blades.push(from, way, flat, c.r + 1.8, 0.62, wide, between(0.06 + late, 0.55 + late, c.t), EDGE.fire);
  }
  const a = c.t - 0.05;
  if (a > 0) {
    const p = s.at(-1.9, c.r + 0.7);
    from.set(p.x, p.y + 0.35, p.z);
    way.set(cos * 0.83, 0.56, -sin * 0.83);
    flat.set(sin, 0.2, cos);
    s.blades.push(from, way, flat, 4.4, 2, 1.35, between(0.05, 0.42, a), EDGE.fire);
  }
  for (let i = 0; i < 7; i++) throwSparks(s, 0, ((i + 0.5) / 7) * c.r, c.t, 7, 2.6, c.seed + i);
  for (let i = 0; i < 16; i++) {
    const side = i % 2 ? 1 : -1;
    const p = s.at(side * (0.3 + 1.2 * (1 - Math.exp(-c.t * 6))), ((i + 0.5) / 16) * c.r);
    s.dust(p.x, p.y + 0.35 + c.t * 0.5, p.z, 0.9 + c.t * 1.4, i, c.t / (0.55 + 0.4 * dice(i, 71)), DUST);
  }
  throwRock(s, 0, c.r, c.t, 12, 0.3, 4, c.seed);
}

/** Blades flung out round (0, 0): `n` of them from radius `r0` to `r1`, turning with the cut. */
function fling(
  s: HeroStage,
  c: Rite,
  n: number,
  r0: number,
  r1: number,
  wide: number,
  life: number,
  hue: number,
): void {
  const u = 1 - (1 - between(0, life * 0.8, c.t)) ** 3;
  const arc = Math.min(1.9, (Math.PI * 1.7) / n);
  for (let i = 0; i < n; i++) {
    const turn = (i / n) * Math.PI * 2 + c.yaw + u * 1.5;
    const at = (r0 + (r1 - r0) * u) * (0.88 + 0.12 * dice(i, c.seed));
    const p = s.at(Math.sin(turn - arc / 2) * at, Math.cos(turn - arc / 2) * at);
    from.set(p.x, p.y + 0.6 + 0.55 * dice(i, c.seed + 1), p.z);
    const face = turn + c.yaw;
    way.set(Math.cos(face), 0.12, -Math.sin(face));
    flat.set(Math.sin(face), 0.18, Math.cos(face));
    s.blades.push(from, way, flat, 2 * at * Math.sin(arc / 2), arc, wide, between(life * 0.25, life, c.t), hue);
  }
}

/** He is gone: the air closes behind him in three hooks of wind and a ring of dust. */
export function drawGale(s: HeroStage, c: Rite): void {
  fling(s, c, 3, 0.7, c.r, 0.75, 0.5, EDGE.wind);
  s.dustRing(c.t, c.r * 1.2, 18, 1.2, c.seed, DUST, 0.8);
}

/** The blow out of hiding: one crescent through the target and a shock of wind over all it splashes. */
export function drawGust(s: HeroStage, c: Rite): void {
  const p = s.at(-c.r * 0.95, 0.4);
  from.set(p.x, p.y + 0.5, p.z);
  way.set(Math.cos(c.yaw) * 0.94, 0.34, -Math.sin(c.yaw) * 0.94);
  flat.set(Math.sin(c.yaw), 0.15, Math.cos(c.yaw));
  s.blades.push(from, way, flat, c.r * 1.9, 2.2, 0.8, between(0.08, 0.5, c.t), EDGE.fire);
  fling(s, c, 4, 0.8, c.r, 0.6, 0.42, EDGE.wind);
  if (crossed(c, 0)) s.mark(0, 0.6, 0, 1.1, 0.8, 0);
  throwRock(s, 0, 0.8, c.t, 14, 0.32, 4.5, c.seed);
  throwSparks(s, 0, 0.8, c.t, 20, 4.5, c.seed);
  s.dustRing(c.t, c.r, 16, 1.3, c.seed, DUST, 0.8);
}

/** The storm lets go: everything still turning is flung out at once. */
export function drawStormEnd(s: HeroStage, c: Rite): void {
  fling(s, c, 5, c.r * 0.5, c.r * 1.45, 1.7, 0.6, EDGE.fire);
  if (crossed(c, 0)) s.mark(0, 0, c.r * 0.3, c.r * 1.05, 1, 0);
  throwRock(s, 0, 0, c.t, 26, 0.4, c.r * 1.7, c.seed);
  throwSparks(s, 0, 0, c.t, 46, c.r * 2, c.seed);
  s.dustRing(c.t, c.r * 1.5, 26, 1.8, c.seed, DUST);
}
