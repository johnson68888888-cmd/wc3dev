// How the fallen emperor wakes: black splinters fly in from all round and shut him into a stone; gold breaks through
// its cracks, it bursts, and the eclipsed god stands in the fire of his own black sun.
import { GROWN } from '../data/calamity-eclipse.ts';
import { dice } from '../fx/dice.ts';
import { camShake } from '../render/camera.ts';
import { CORONA, coronaRing, crag, scatter, unit } from './crags.ts';
import { brokeAt, dustWall, type OmenShow, plates, TAU } from './show-kit.ts';

/** Seconds after the first splinter moves at which the stone bursts, and its middle and half width in metres. */
const BURST = 1.75;
const STONE = { high: 9.4, tall: 9.6, wide: 4.9 } as const;
const PARTS = 96;

export const shroudShow: OmenShow = (s, o, a) => {
  if (a > BURST + 3) return;
  const cut = brokeAt(o, a);
  const b = cut >= 0 ? cut : a - BURST;
  const strain = unit((a - 0.95) / (BURST - 0.95));
  for (let i = 0; i < PARTS; i++) {
    const h = 1 - (2 * (i + 0.5)) / PARTS;
    const turn = i * 2.39996;
    const r = STONE.wide * Math.sqrt(1 - h * h);
    const [dx, dz] = [Math.sin(turn), Math.cos(turn)];
    const u = unit((a - 0.35 * dice(i, 1)) / 0.62) ** 2.4;
    if (u <= 0) continue;
    const y = o.y + STONE.high + h * STONE.tall;
    if (b > 0) {
      if (i % 2)
        scatter(
          s,
          [o.x + dx * r, y, o.z + dz * r],
          b,
          { n: 4, speed: 21, size: 3, up: 0.35, yaw: turn, sun: 1, heat: 3 },
          i * 9,
        );
      continue;
    }
    const off = (1 - u) * (9 + 9 * dice(i, 2));
    const round = turn + (1 - u) * 1.1;
    const shake = strain * 0.09 * Math.sin(a * 83 + i);
    const p = [o.x + Math.sin(round) * (r + off + shake), y - off * 0.5, o.z + Math.cos(round) * (r + off + shake)];
    const spin = (1 - u) * 5;
    const way = [dx * (h * -0.5) + Math.sin(spin + i) * (1 - u), 1, dz * (h * -0.5) + Math.cos(spin + i) * (1 - u)];
    const long = 4.6 + 2 * dice(i, 3);
    s.glass.put('shard', p, way, i, long, long * 1.05, 0.3 + 2 * strain ** 1.5, strain);
  }
  if (b > 0) return;
  dustWall(s, o.x, o.z, 1.5, 6, a - 0.6, 20, 1.6, o.seed);
  camShake(0.05 * strain);
};
/** He throws it off. */
export const ariseShow: OmenShow = (s, o, a) => {
  if (a > 3.6) return;
  coronaRing(s, o.x, o.z, a, { r: 2.6, high: 21, out: 3 }, o.seed);
  coronaRing(s, o.x, o.z, a - 0.09, { r: 5.4, high: 11, out: 5 }, o.seed + 40);
  for (let i = 0; i < 26; i++) {
    const j = o.seed + i * 5;
    const turn = ((i + 0.6 * dice(j, 1)) / 26) * TAU;
    const r = 6.4 + 2.4 * dice(j, 2);
    const [x, z] = [o.x + Math.sin(turn) * r, o.z + Math.cos(turn) * r];
    const long = 3.6 + 4 * dice(j, 3);
    crag(s, x, z, a - 0.04 - 0.05 * dice(j, 4), { turn, lean: 0.45 + 0.3 * dice(j, 5), long, stands: 1.1, sun: 1 }, j);
  }
  dustWall(s, o.x, o.z, 3, 14, a, 54, 2.7, o.seed);
  plates(s, o.x, o.z, 6, a, 14, 2.8, o.seed);
  s.hurl(o.x, o.z, 4, a, 24, 15, 1.6, o.seed);
  if (a < 0.3) s.air.glow(o.x, o.y + 9 * GROWN, o.z, 9, CORONA, 1.4 * (1 - a / 0.3));
  camShake(0.2 * Math.exp(-a * 4));
};
