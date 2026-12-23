// What the blows of the eclipsed god do, and which of them he picks.
import { ECLIPSE, FACETS } from '../data/calamity-eclipse.ts';
import { BLADES, FLASH, PYRE, REAP, SUNFALL, type SunMove } from '../data/calamity-sun.ts';
import { groundY } from '../world/heights.ts';
import { after, omen } from './arena.ts';
import { ahead, flankOf, lightFacet, run, worth } from './cut-kit.ts';
import type { FallenEmperor } from './eclipse.ts';
import { holdPrey, mangle, type Prey, preyNear, throwPrey, tossPrey } from './prey.ts';
import { inStrip } from './strip.ts';

const { dmg: D } = ECLIPSE;
type Blow = (m: FallenEmperor, k: number) => void;
/** Away from (x, z), `far` metres. */
function blown(p: Prey, x: number, z: number, far: number): void {
  const d = Math.hypot(p.x - x, p.z - z) || 1;
  throwPrey(p, (p.x - x) / d, (p.z - z) / d, far);
}
const reap: Blow = (m, k) => {
  const armed = k === 1 && m.facets >= FACETS.full;
  if (armed) m.facets = 0;
  const wide = armed ? 1.4 : 1;
  const { x, z, yaw } = m;
  omen('reap', x, groundY(x, z), z, yaw, wide, [k]);
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  const strip = { ...REAP, half: REAP.half * wide };
  run(m, strip, (p) => {
    throwPrey(p, s, c, 1.6);
    mangle(p, D * REAP.share * wide);
  });
  run(m, strip, (p) => mangle(p, D * REAP.burns.share), REAP.burns.wait);
};
/** Which way cut `i` crosses the circle, as an angle from the way he came. */
export const flashTurn = (i: number): number => ((i * 1.93 + 0.5) % Math.PI) - Math.PI / 2;
const flash: Blow = (m, k) => {
  const { x, z } = m.aim;
  const { r, cuts, first, beat, half } = FLASH;
  if (k) {
    omen('burst', x, groundY(x, z), z, m.yaw, r);
    for (const p of preyNear(x, z, r)) {
      blown(p, x, z, 2.5);
      tossPrey(p, 2.6);
      mangle(p, D * FLASH.burst);
    }
    return;
  }
  m.own(omen('flash', x, groundY(x, z), z, m.yaw, r, [m.x, m.z]));
  lightFacet(m, preyNear(x, z, r).length);
  for (let i = 0; i < cuts; i++)
    after(m, first + beat * i, () => {
      for (const p of preyNear(x, z, r)) {
        if (!inStrip(p, x, z, m.yaw + flashTurn(i), -r, r, half)) continue;
        holdPrey(p, 0.35);
        mangle(p, D * FLASH.share);
      }
    });
};
const pyre: Blow = (m) => {
  const { x, z, yaw } = m;
  const { turns, from, hop, hops, beat, r } = PYRE;
  m.own(omen('pyre', x, groundY(x, z), z, yaw, 1));
  lightFacet(m, ahead(m, from, from + hop * hops, 6).length);
  for (const turn of turns)
    for (let i = 1; i <= hops; i++)
      after(m, beat * i, () => {
        const d = from + hop * i;
        const last = i === hops ? PYRE.last : 0;
        const [px, pz] = [x + Math.sin(yaw + turn) * d, z + Math.cos(yaw + turn) * d];
        for (const p of preyNear(px, pz, r + last * 2)) {
          tossPrey(p, 2 + last * 2);
          mangle(p, D * (PYRE.share + last));
        }
      });
};
/** Where sword `i` of the ring stands. */
export function ringSpot(i: number, x: number, z: number, yaw: number): [x: number, z: number, turn: number] {
  const turn = yaw + (i / BLADES.n) * Math.PI * 2 + 0.3;
  return [x + Math.sin(turn) * BLADES.r, z + Math.cos(turn) * BLADES.r, turn];
}
/** They come down one here, one there. */
export const ringOrder = (i: number): number => (i * 3) % BLADES.n;
const blades: Blow = (m, k) => {
  const { x, z } = m.aim;
  const { n, r, first, beat, half } = BLADES;
  if (!k) {
    m.own(omen('blades', x, groundY(x, z), z, m.yaw, r));
    lightFacet(m, preyNear(x, z, r + 1).length);
    for (let i = 0; i < n; i++)
      after(m, first + beat * ringOrder(i), () => {
        const [px, pz] = ringSpot(i, x, z, m.yaw);
        for (const p of preyNear(px, pz, half + 0.8)) {
          holdPrey(p, 0.4);
          mangle(p, D * BLADES.share);
        }
      });
    return;
  }
  after(m, BLADES.shuts, () => {
    omen('burst', x, groundY(x, z), z, m.yaw, r + 1);
    for (const p of preyNear(x, z, r + 1)) {
      tossPrey(p, 3.5);
      blown(p, x, z, 2);
      mangle(p, D * BLADES.burst);
    }
  });
};
function sunk(m: FallenEmperor): Prey[] {
  const { from, to, safe, wide } = SUNFALL;
  const [s, c] = [Math.sin(m.yaw), Math.cos(m.yaw)];
  return ahead(m, from, to, wide).filter((p) => Math.abs((p.x - m.x) * c - (p.z - m.z) * s) > safe + p.r);
}
const fall: Blow = (m, k) => {
  if (k) return;
  const { x, z, yaw } = m;
  const list = ahead(m, SUNFALL.from, SUNFALL.to, SUNFALL.half);
  lightFacet(m, list.length);
  for (const p of list) mangle(p, D * SUNFALL.share);
  after(m, SUNFALL.slam, () => {
    for (const p of sunk(m)) {
      const side = flankOf(p, x, z, yaw);
      throwPrey(p, -Math.cos(yaw) * side, Math.sin(yaw) * side, 2.4);
      holdPrey(p, 0.9);
      mangle(p, D * SUNFALL.crush);
    }
  });
  after(m, SUNFALL.slam + SUNFALL.flood.wait, () => {
    for (const p of sunk(m)) mangle(p, D * SUNFALL.flood.share);
  });
};
export const SUN_LAND: Readonly<Record<string, Blow>> = {
  Reap: reap,
  Flash: flash,
  Pyre: pyre,
  Blades: blades,
  Fall: fall,
};
export function chooseSun(m: FallenEmperor, mark: Prey): SunMove | undefined {
  const d = m.distance(mark);
  if (Math.abs(m.bearing(mark)) > 0.4) return undefined;
  const can = (move: SunMove) => m.waits(move) <= 0;
  if (can('Fall') && worth(ahead(m, SUNFALL.from, SUNFALL.to, SUNFALL.wide)) >= 7) return 'Fall';
  if (can('Flash') && d > 7 && d < FLASH.far) return 'Flash';
  if (can('Blades') && d > 6 && d < 22) return 'Blades';
  if (can('Pyre') && d > 3 && d < 20) return 'Pyre';
  return d < REAP.to * 0.7 ? 'Reap' : undefined;
}
