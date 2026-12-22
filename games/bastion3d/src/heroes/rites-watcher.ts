// The watcher: an arrow that ploughs its line, a star that opens the fire rain, and the pressure wave of dawn.

import * as T from 'three/webgpu';
import { between } from '../data/cast-beat.ts';
import { PIERCE_RITE, RITE_BLOW } from '../data/hero-rites.ts';
import { dice } from '../fx/cards.ts';
import { RITE } from '../fx/ritual-batch.ts';
import { TONE } from '../fx/ritual-mats.ts';
import { throwRock, throwSparks } from '../fx/thrown.ts';
import { crossed, DUST, EDGE, flat, type HeroStage, type Rite, upthrust } from './hero-stage.ts';

const from = new T.Vector3();
const way = new T.Vector3();

export function drawPierce(s: HeroStage, c: Rite): void {
  const P = PIERCE_RITE;
  const sin = Math.sin(c.yaw);
  const cos = Math.cos(c.yaw);
  const reach = c.r * between(0, P.flight, c.t);
  const was = c.r * between(0, P.flight, c.was);
  for (let d = Math.ceil(was / 0.3) * 0.3; d < reach; d += 0.3)
    s.mark(0, d, 0, 0.46 + 0.14 * Math.sin(d * 2.3), 0.42, 0);
  const tip = s.at(0, reach);
  const y = tip.y + c.high * (1 - 0.35 * (reach / c.r));
  const { x, z } = tip;
  way.set(sin, 0, cos);
  if (c.t < P.flight) RITE.arrowhead.link(x - sin * P.long, y, z - cos * P.long, x, y, z, P.long, 0.94, 16);
  const glow = 1 - between(P.flight * 0.6, 0.42, c.t);
  const tail = Math.min(reach, 7 + 13 * between(P.flight, 0.4, c.t));
  RITE.column.link(x - sin * tail, y, z - cos * tail, x, y, z, 0.62, 0.8 * glow, TONE.wind);
  // air torn off both sides of the head
  for (const side of [-1, 1]) {
    from.set(x - sin * 7.5, y - 0.2, z - cos * 7.5);
    flat.set(cos * side, 0.35, -sin * side);
    s.blades.push(from, way, flat, Math.min(7.5, reach + 0.1), 0.62, 0.62, between(0.05, 0.5, c.t), EDGE.wind);
  }
  for (let i = 0; i < P.clods; i++) {
    const d = ((i + dice(i, c.seed)) / P.clods) * c.r;
    const a = c.t - (d / c.r) * P.flight;
    if (a <= 0) continue;
    throwRock(s, 0, d, a, 2, 0.34, 2.6, i + c.seed);
    const side = i % 2 ? 1 : -1;
    const p = s.at(side * (0.3 + 1.1 * (1 - Math.exp(-a * 6))), d);
    s.dust(p.x, p.y + 0.3 + a * 0.6, p.z, 0.8 + a * 1.3, i, a / (0.6 + 0.4 * dice(i, 62)), DUST);
  }
  const end = c.t - P.flight;
  if (crossed(c, P.flight)) s.mark(0, c.r, 0, 1.1, 0.35, 0);
  throwRock(s, 0, c.r, end, 14, 0.42, 4, c.seed + 5);
  throwSparks(s, 0, c.r, end, 16, 4.4, c.seed);
}

/** The first and greatest stone of the rain: it swells out of the sky and bursts in the middle of the patch. */
export function drawComet(s: HeroStage, c: Rite): void {
  const land = RITE_BLOW.comet.at;
  const a = c.t - land;
  if (a < 0) {
    const h = -a * 46;
    const p = s.at(-h * 0.34, -h * 0.24);
    const y = s.at(0, 0).y + h + 0.4;
    const px = c.x - h * 0.34;
    const pz = c.z - h * 0.24;
    RITE.rock.stand(px, y, pz, 0.95, 1.15, 1.1, TONE.magma, c.t * 4, c.t * 9);
    RITE.column.link(px, y, pz, px - 2.6, y + 7.4, pz - 1.8, 2.1, 0.55, TONE.magma);
    for (let i = 0; i < 9; i++)
      s.smoke(px - i * 0.36, y + 0.8 + i * 1.05, pz - i * 0.25, 1 + i * 0.24, i, 0.08 + i * 0.07);
    s.spark(p.x, s.at(0, 0).y + 0.3, p.z, 0.1, 0.4, 0.4);
    return;
  }
  if (crossed(c, land)) {
    s.mark(0, 0, 0, c.r * 0.55, 1, 0);
    for (let i = 0; i < 11; i++) {
      const turn = i * 2.4 + c.seed;
      const d = c.r * (0.4 + 0.5 * dice(i, c.seed));
      s.mark(Math.sin(turn) * d, Math.cos(turn) * d, 0, c.r * (0.12 + 0.16 * dice(i, c.seed + 1)), 0.95, 0);
    }
  }
  for (let i = 0; i < 13; i++) {
    const turn = i * 2.4 + c.seed;
    const p = s.at(Math.sin(turn) * (1 + 0.8 * dice(i, 63)), Math.cos(turn) * (1 + 0.8 * dice(i, 63)));
    const up = upthrust(a, 0.08);
    const size = 0.6 + 0.7 * dice(i, 64);
    const down = between(1.3, 1.9, a) * 0.8;
    s.crust.push(
      p.x,
      p.y - 0.25 + up * 0.3 - down,
      p.z,
      size,
      size,
      size,
      turn,
      -0.8 * up,
      0.3,
      Math.max(0, 1 - a * 0.7),
    );
  }
  throwRock(s, 0, 0, a, 30, 0.5, c.r * 1.5, c.seed);
  throwSparks(s, 0, 0, a, 40, c.r * 1.7, c.seed);
  for (let i = 0; i < 9; i++) {
    const p = s.at(Math.sin(i * 2.4) * (0.4 + a * 1.4), Math.cos(i * 2.4) * (0.4 + a * 1.4));
    s.smoke(p.x, p.y + 0.8 + a * 2.4 * (0.5 + dice(i, 65)), p.z, 1.6 + a * 2, i, a / 1.3);
  }
}

/** Light strikes down and the air is driven out from under the wings, over everything it stuns. */
export function drawDawn(s: HeroStage, c: Rite): void {
  const r = c.r * (0.12 + 0.88 * (1 - (1 - between(0, 0.38, c.t)) ** 3));
  const age = between(0.12, 0.62, c.t);
  for (let i = 0; i < 7; i++) {
    const turn = i * 0.898 + 0.3 * dice(i, c.seed);
    const arc = 0.62 + 0.3 * dice(i, c.seed + 1);
    const at = r * (0.86 + 0.14 * dice(i, c.seed + 2));
    const p = s.at(Math.sin(turn - arc / 2) * at, Math.cos(turn - arc / 2) * at);
    from.set(p.x, p.y + 0.55, p.z);
    way.set(Math.cos(turn), 0, -Math.sin(turn));
    flat.set(Math.sin(turn), 0.25, Math.cos(turn));
    s.blades.push(from, way, flat, 2 * at * Math.sin(arc / 2), arc, 0.5 + 0.05 * r, age, EDGE.sun);
  }
  s.dustRing(c.t, c.r, 34, 1.7, c.seed, [0.5, 0.39, 0.2]);
}
