// What the matriarch's moves do when they land. Every blow counts a victim once.
import {
  BITE,
  BURROW,
  HUNGER,
  JAWS,
  MATRIARCH,
  matriarchClip,
  SIPHON,
  SPIT,
  SWEEP,
} from '../data/calamity-matriarch.ts';
import { dice } from '../fx/dice.ts';
import { ARENA, after, deed, omen } from './arena.ts';
import { floorY } from './lens.ts';
import type { Matriarch } from './matriarch.ts';
import type { OmenKind } from './omen-kinds.ts';
import { crackPrey, dragPrey, holdPrey, mangle, type Prey, preyNear, throwPrey, tossPrey } from './prey.ts';

const { dmg: D } = MATRIARCH;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Whoever stands in the fan `reach` long and `fan` to each side, measured from `from` metres ahead of her. */
function fanned(m: Matriarch, from: number, reach: number, fan: number): Prey[] {
  const [x, , z] = m.spot([from, 0, 0]);
  return preyNear(x, z, reach).filter((p) => {
    const d = Math.hypot(p.x - x, p.z - z);
    const slack = d > 0.1 ? Math.atan2(p.r, d) : 3;
    return Math.abs(wrap(Math.atan2(p.x - x, p.z - z) - m.yaw)) <= fan + slack;
  });
}
/** Drinks a share of what a wound cost while she rages. */
const leech = (m: Matriarch, cost: number): void => {
  if (m.frenzy > 0) m.heal(cost * HUNGER.leech);
};
function bite(m: Matriarch): void {
  const caught = fanned(m, BITE.from, BITE.reach, BITE.fan);
  const [x, y, z] = m.spot(matriarchClip('Bite').at?.[0] ?? [9, 2, 0]);
  omen('chomp', x, y, z, m.yaw, caught.length ? 1 : 0.6);
  for (const p of caught) {
    crackPrey(p, BITE.sunder, BITE.sunderTime);
    leech(m, mangle(p, D * BITE.share * (m.frenzy > 0 ? HUNGER.bite : 1)));
  }
  if (caught.some((p) => p.kind !== 'wall')) m.feed();
}
function sweep(m: Matriarch): void {
  omen('lash', m.x, 0, m.z, m.yaw, SWEEP.r);
  for (const p of preyNear(m.x, m.z, SWEEP.r)) {
    if (!m.behind(p)) continue;
    const d = Math.hypot(p.x - m.x, p.z - m.z) || 1;
    throwPrey(p, (p.x - m.x) / d, (p.z - m.z) / d, SWEEP.push);
    tossPrey(p, 1.8);
    holdPrey(p, SWEEP.daze);
    leech(m, mangle(p, D * SWEEP.share));
  }
}
/** One of three globs, thrown at where the crowd is and to its sides; each leaves a pool that eats. */
function spit(m: Matriarch, k: number): void {
  const from = m.spot(matriarchClip('Spit').at?.[k] ?? [7, 5, 0]);
  const side = (k - 1) * SPIT.spread;
  const [dx, dz] = [Math.sin(m.yaw), Math.cos(m.yaw)];
  const x = m.aim.x + dz * side + (dice(ARENA.serial, 1) - 0.5) * 1.4;
  const z = m.aim.z - dx * side + (dice(ARENA.serial, 2) - 0.5) * 1.4;
  omen('glob', from[0], from[1], from[2], m.yaw, SPIT.flight, [x, floorY(x, z), z]);
  after(undefined, SPIT.flight, splashDown, x, z);
}
const simmer = deed('spit-simmer', (_: undefined, x: number, z: number) => {
  for (const p of preyNear(x, z, SPIT.r)) if (p.kind !== 'wall') mangle(p, D * SPIT.burn);
});
const splashDown = deed('spit-splash', (_: undefined, x: number, z: number) => {
  omen('pool', x, floorY(x, z), z, 0, SPIT.r);
  for (const p of preyNear(x, z, SPIT.r)) mangle(p, D * SPIT.share);
  for (let t = SPIT.tick; t < SPIT.lasts; t += SPIT.tick) after(undefined, t, simmer, x, z);
});
function siphon(m: Matriarch, k: number): void {
  if (k < 6) {
    for (const p of fanned(m, BITE.from, SIPHON.reach, SIPHON.fan)) mangle(p, D * SIPHON.share);
    return;
  }
  const [x, , z] = m.spot([8, 0, 0]);
  omen('chomp', x, 3, z, m.yaw, 1.15);
  for (const p of preyNear(x, z, SIPHON.snap)) {
    mangle(p, D * SIPHON.end, true);
    if (p.kind !== 'wall') m.feed();
  }
  m.heal((MATRIARCH.hp - m.hp) * SIPHON.heal);
}
function plunge(m: Matriarch): void {
  const [x, , z] = m.spot(matriarchClip('Dive').at?.[0] ?? [6, 0, 0]);
  Object.assign(m.gate, { x, z });
  omen('plunge', x, floorY(x, z), z, m.yaw, 1);
}
function erupt(m: Matriarch, k: number): void {
  if (k === 0) {
    const { x, z } = m.aim;
    omen('breach', x, floorY(x, z), z, m.yaw, BURROW.r);
    for (const p of preyNear(x, z, BURROW.r)) {
      const d = Math.hypot(p.x - x, p.z - z) || 1;
      throwPrey(p, (p.x - x) / d, (p.z - z) / d, BURROW.push);
      tossPrey(p, 7.5 - 0.7 * d);
      holdPrey(p, BURROW.daze);
      mangle(p, D * BURROW.share);
    }
    return;
  }
  // the front of her comes down like a felled tower
  const [x, , z] = m.spot([0, 0, 0]);
  omen('fall', x, floorY(x, z), z, m.yaw, BURROW.wide);
  const [dx, dz] = [Math.sin(m.yaw), Math.cos(m.yaw)];
  for (const p of preyNear(x, z, 9)) {
    const along = (p.x - x) * dx + (p.z - z) * dz;
    const off = (p.x - x) * dz - (p.z - z) * dx;
    if (Math.abs(along) > 8 || Math.abs(off) > BURROW.wide + p.r) continue;
    throwPrey(p, dz * (Math.sign(off) || 1), -dx * (Math.sign(off) || 1), 2.4);
    tossPrey(p, 1.5);
    mangle(p, D * BURROW.crush);
  }
}
function devour(m: Matriarch, k: number): void {
  if (k !== 0) return;
  m.aimJaws();
  const { x, z } = m.aim;
  const from = m.spot([7.6, 0, 0]);
  m.own(omen('jaws', x, floorY(x, z), z, m.yaw, JAWS.r, [from[0], from[2]]));
  after(m, JAWS.bite, shut, x, z);
}
const shut = deed('jaws-shut', (m: Matriarch, x: number, z: number) => {
  for (const p of preyNear(x, z, JAWS.r)) {
    const inner = Math.hypot(p.x - x, p.z - z) < JAWS.throat;
    holdPrey(p, JAWS.daze);
    mangle(p, D * (inner ? JAWS.swallow : JAWS.share), true);
    if (p.kind !== 'wall') m.feed();
  }
});
/** Out of the nest: the ground bursts, both great scythes come down on its rim, and she screams over them all. */
function hatched(m: Matriarch, k: number): void {
  const { leap = 0 } = matriarchClip('Birth');
  const at = (kind: OmenKind, ahead: number, right: number, size: number): void => {
    const [x, , z] = m.spot([ahead - leap, 0, right]);
    omen(kind, x, floorY(x, z), z, m.yaw, size);
  };
  if (k === 0) at('breach', 0, 0, 3);
  else if (k === 2) at('rage', 0, 0, 1);
  else for (const side of [-6.1, 6.1]) at('tread', 8, side, 1.3);
}
const LAND: Record<string, (m: Matriarch, k: number) => void> = {
  Bite: bite,
  Sweep: sweep,
  Spit: spit,
  Siphon: siphon,
  Dive: plunge,
  Breach: erupt,
  Devour: devour,
  Birth: hatched,
  Frenzy(m) {
    m.frenzy = HUNGER.lasts;
    omen('rage', m.x, 0, m.z, m.yaw, 1);
  },
};
export const landMove = (m: Matriarch, k: number): void => LAND[m.clip]?.(m, k);

const crossed = (m: Matriarch, was: number, at: number): boolean => was < at && m.t >= at;
/** What goes on between the blows: the pull of her breath, the pit's, and the furrow of her way below. */
const DURING: Record<string, (m: Matriarch, was: number, dt: number) => void> = {
  Siphon(m, was, dt) {
    if (crossed(m, was, 0.7)) m.own(omen('draught', m.x, 0, m.z, m.yaw, SIPHON.reach));
    if (m.t < 0.8 || m.t > 2.86) return;
    const [x, , z] = m.spot([7.6, 0, 0]);
    for (const p of fanned(m, BITE.from, SIPHON.reach, SIPHON.fan)) dragPrey(p, x, z, SIPHON.pull, dt);
  },
  Dive(m, was) {
    if (!crossed(m, was, BURROW.lock)) return;
    const back = matriarchClip('Dive').seconds - BURROW.lock + BURROW.under + (matriarchClip('Breach').hits?.[0] ?? 0);
    omen('ridge', m.gate.x, 0, m.gate.z, m.yaw, back, [m.aim.x, m.aim.z]);
  },
  Death(m, was) {
    if (crossed(m, was, 1.15)) omen('fall', m.x, floorY(m.x, m.z), m.z, m.yaw, 1);
  },
  Devour(m, _was, dt) {
    const a = m.t - (matriarchClip('Devour').hits?.[0] ?? 0);
    if (a < JAWS.opens || a > JAWS.still) return;
    for (const p of preyNear(m.aim.x, m.aim.z, JAWS.r)) dragPrey(p, m.aim.x, m.aim.z, JAWS.drag, dt);
  },
};
export const duringMove = (m: Matriarch, was: number, dt: number): void => DURING[m.clip]?.(m, was, dt);
