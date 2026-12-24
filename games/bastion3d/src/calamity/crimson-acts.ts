// What the widow does with her bare hands once she is awake, and which of it she picks.
import { type CrimsonMove, LANCE, PUPPETS, RIP, SWARM } from '../data/calamity-crimson.ts';
import { WALTZ } from '../data/calamity-waltz.ts';
import { WIDOW } from '../data/calamity-widow.ts';
import { after, deed, omen } from './arena.ts';
import { worth } from './cut-kit.ts';
import { floorY } from './lens.ts';
import {
  alivePrey,
  dragPrey,
  hangPrey,
  holdPrey,
  lifeIn,
  mangle,
  type Prey,
  preyNear,
  tossPrey,
  whereIs,
} from './prey.ts';
import { inStrip } from './strip.ts';
import { duringWaltz, landWaltz } from './waltz-acts.ts';
import type { PaleWidow } from './widow.ts';
import { bloodlet, callIn, drivePrey, spotsOf } from './widow-kit.ts';

const { sin, cos, abs, min, max, hypot } = Math;
const before = (m: PaleWidow, reach: number, fan: number): Prey[] =>
  preyNear(m.x, m.z, reach).filter((p) => abs(m.bearing(p)) < fan);
const ahead = (m: PaleWidow, d: number): [number, number] => [m.x + sin(m.yaw) * d, m.z + cos(m.yaw) * d];
function rip(m: PaleWidow, k: number): void {
  const { x, z, yaw } = m;
  if (k < 2) {
    m.own(omen('claw', x, floorY(x, z), z, yaw, RIP.reach, [k ? -1 : 1, 1.3, 0.3]));
    for (const p of before(m, RIP.reach, RIP.fan)) bloodlet(p, RIP.share);
    return;
  }
  m.own(omen('cross', x, floorY(x, z), z, yaw, RIP.long));
  const list = torn(x, z, yaw);
  callIn(m, list);
  for (const p of list) {
    if (!alivePrey(p)) continue;
    drivePrey(p, x, z, 1.5);
    bloodlet(p, RIP.cross);
  }
  after(m, RIP.wait, furrowsErupt, x, z, yaw);
}
const torn = (x: number, z: number, yaw: number): Prey[] =>
  preyNear(x, z, RIP.long + 2).filter((p) => inStrip(p, x, z, yaw, 0, RIP.long, RIP.half));
const furrowsErupt = deed('rip-erupts', (_m: PaleWidow, x: number, z: number, yaw: number) => {
  for (const p of torn(x, z, yaw)) {
    tossPrey(p, 2);
    bloodlet(p, RIP.erupts);
  }
});
/** It goes to the thick of them and stands there; `path`: where it left her hand, and where it stands. */
function lance(m: PaleWidow): void {
  const [hx, hy, hz] = m.spot(m.clipOf().at?.[0] ?? [5, 18, 0]);
  const { x, z } = m.aim;
  const d = hypot(x - m.x, z - m.z);
  m.own(omen('lance', hx, hy + floorY(m.x, m.z), hz, m.yaw, LANCE.r, [x, z]));
  after(m, LANCE.flight, lanceFlies, d);
  after(m, LANCE.flight + LANCE.blooms, thornsBloom, x, z);
}
const lanceFlies = deed('lance-flies', (m: PaleWidow, d: number) => {
  for (const p of preyNear(m.x, m.z, d + 4)) {
    if (!inStrip(p, m.x, m.z, m.yaw, 3, d + 3, LANCE.half)) continue;
    drivePrey(p, m.x, m.z, 2.5);
    bloodlet(p, LANCE.share);
  }
});
const thornsBloom = deed('lance-blooms', (_m: PaleWidow, x: number, z: number) => {
  for (const p of preyNear(x, z, LANCE.r)) {
    tossPrey(p, 2.5);
    holdPrey(p, 0.6);
    bloodlet(p, LANCE.forest);
  }
});
function swarm(m: PaleWidow, k: number): void {
  if (!k) {
    const { x, z } = m.left;
    m.own(omen('river', x, floorY(x, z), z, m.yaw, SWARM.long));
    return;
  }
  m.own(omen('alight', m.x, floorY(m.x, m.z), m.z, m.yaw, SWARM.r));
  for (const p of preyNear(m.x, m.z, SWARM.r)) {
    drivePrey(p, m.x, m.z, 4);
    bloodlet(p, SWARM.burst);
  }
}
const [DRAWN, LET] = PUPPETS.draws;
function puppets(m: PaleWidow, k: number): void {
  if (!k) {
    m.drinks = before(m, PUPPETS.reach, PUPPETS.fan)
      .filter((p) => p.kind !== 'wall')
      .slice(0, PUPPETS.most);
    m.own(omen('strings', m.x, floorY(m.x, m.z), m.z, m.yaw, 1, spotsOf(m.drinks)));
    const hangs = LET - (m.clipOf().hits?.[0] ?? 0);
    for (const p of m.drinks) hangPrey(p, PUPPETS.high, hangs);
    for (let i = 0; i < PUPPETS.sips; i++) after(m, 0.1 + (i * hangs) / PUPPETS.sips, sip, i);
    return;
  }
  const [x, z] = ahead(m, PUPPETS.heap);
  m.own(omen('crush', x, floorY(x, z), z, m.yaw, PUPPETS.r));
  const list = m.drinks.filter(alivePrey);
  const held = new Set(list.map((p) => p.key));
  m.drinks = [];
  for (const p of list) bloodlet(p, PUPPETS.crush);
  for (const p of preyNear(x, z, PUPPETS.r)) {
    drivePrey(p, x, z, 4);
    tossPrey(p, 2.5);
    if (!held.has(p.key)) bloodlet(p, PUPPETS.crush * 0.5);
  }
}
const sip = deed('puppets-sip', (m: PaleWidow, i: number) => {
  for (const p of m.drinks) {
    if (!alivePrey(p)) continue;
    // a hero shakes it off after the first
    if (p.kind !== 'hero' || !i) holdPrey(p, 0.35);
    m.heal(mangle(p, WIDOW.dmg * PUPPETS.share) * PUPPETS.heals);
  }
});
const LAND: Readonly<Record<string, (m: PaleWidow, k: number) => void>> = {
  Rip: rip,
  Lance: lance,
  Swarm: swarm,
  Puppets: puppets,
  Banquet: landWaltz,
  /** The bud goes to pieces: everybody is thrown back once, and nobody hurt. */
  Unfurl(m) {
    omen('unfurl', m.x, floorY(m.x, m.z), m.z, m.yaw, 1);
    for (const p of preyNear(m.x, m.z, 12)) drivePrey(p, m.x, m.z, 4);
  },
};
export const landCrimson = (m: PaleWidow, k: number): void => LAND[m.clip]?.(m, k);

/** Where the swarm is at second `t` of the clip, and who is under it: each of them once. */
function flows(m: PaleWidow, was: number): void {
  const along = (t: number) => SWARM.long * min(1, max(0, (t - SWARM.from) / (SWARM.to - SWARM.from - 0.1)));
  const [a, b] = [along(was), along(m.t)];
  if (b <= a) return;
  const { x, z } = m.left;
  m.x = x + sin(m.yaw) * b;
  m.z = z + cos(m.yaw) * b;
  for (const p of preyNear(m.x, m.z, SWARM.half + 3)) {
    const [dx, dz] = [p.x - x, p.z - z];
    const far = dx * sin(m.yaw) + dz * cos(m.yaw);
    if (far <= a || far > b || abs(dx * cos(m.yaw) - dz * sin(m.yaw)) > SWARM.half + p.r) continue;
    holdPrey(p, 0.35);
    const hp = lifeIn(p);
    bloodlet(p, SWARM.share);
    if (p.kind !== 'wall') m.heal(max(0, hp - lifeIn(p)) * SWARM.heals);
  }
}
export function duringCrimson(m: PaleWidow, was: number, dt: number): void {
  const { clip, t } = m;
  if (clip === 'Swarm') flows(m, was);
  else if (clip === 'Rip' && t > 0.14 && t < 0.34) {
    const gap = hypot(m.aim.x - m.x, m.aim.z - m.z) - RIP.leaves;
    const by = min(max(0, gap), (RIP.runs / 0.2) * dt);
    m.x += sin(m.yaw) * by;
    m.z += cos(m.yaw) * by;
  } else if (clip === 'Puppets' && t > DRAWN && t < LET) {
    const [x, z] = ahead(m, PUPPETS.heap);
    for (const p of m.drinks) if (alivePrey(p)) dragPrey({ ...p, ...whereIs(p) }, x, z, 22 * (t - DRAWN), dt);
  } else if (clip === 'Banquet') duringWaltz(m, was, dt);
}
export function chooseCrimson(m: PaleWidow, mark: Prey): CrimsonMove | undefined {
  if (abs(m.bearing(mark)) > 0.45) return undefined;
  const d = m.distance(mark);
  const can = (move: CrimsonMove) => m.waits(move) <= 0;
  if (can('Banquet') && d < 26 && worth(preyNear(mark.x, mark.z, WALTZ.r)) >= 8) return 'Banquet';
  if (can('Puppets') && d < PUPPETS.reach && worth(before(m, PUPPETS.reach, PUPPETS.fan)) >= 5) return 'Puppets';
  if (can('Lance') && d > 8 && d < LANCE.far) return 'Lance';
  if (can('Swarm') && d > 6 && d < SWARM.long * 0.7) return 'Swarm';
  return d < RIP.reach ? 'Rip' : undefined;
}
