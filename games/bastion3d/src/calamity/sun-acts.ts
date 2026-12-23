// What the blows of the eclipsed god do, and which of them he picks.
import { ECLIPSE, FACETS } from '../data/calamity-eclipse.ts';
import { BLADES, FLASH, PYRE, REAP, SEVEN, type SunMove, VAULT_AHEAD, VAULTS } from '../data/calamity-sun.ts';
import { groundY } from '../world/heights.ts';
import { after, omen } from './arena.ts';
import { ahead, lightFacet, run, worth } from './cut-kit.ts';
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
/** Where falling sword `i` strikes, and how long after the fist. */
export function rainSpot(i: number, x: number, z: number, yaw: number): [x: number, z: number] {
  const turn = yaw + i * 2.4;
  const far = 1.5 + 5.6 * Math.sqrt((i + 0.5) / BLADES.n);
  return [x + Math.sin(turn) * far, z + Math.cos(turn) * far];
}
export const rainAt = (i: number): number =>
  BLADES.falls + (BLADES.lasts - BLADES.falls) * (i / (BLADES.n - 1)) ** 0.65;
function comeDown(m: FallenEmperor, r: number, share: number): void {
  const { x, z } = m.aim;
  omen('burst', x, groundY(x, z), z, m.yaw, r);
  for (const p of preyNear(x, z, r)) {
    tossPrey(p, 3.5);
    blown(p, x, z, 2.4);
    holdPrey(p, 0.6);
    mangle(p, D * share);
  }
}
const blades: Blow = (m, k) => {
  const { x, z } = m.aim;
  const { n, r, first, beat, half } = BLADES;
  if (k === 2) comeDown(m, r + 1, BLADES.burst);
  if (k === 1)
    for (let i = 0; i < n; i++)
      after(m, rainAt(i), () => {
        const [px, pz] = rainSpot(i, x, z, m.yaw);
        for (const p of preyNear(px, pz, BLADES.hit)) {
          holdPrey(p, 0.3);
          mangle(p, D * BLADES.rains);
        }
      });
  if (k) return;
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
};
type Place = Readonly<{ x: number; z: number; yaw: number }>;
/** Where shadow `i` stands up round `o`, and which way it cuts: past the middle, so that no two lanes are one. */
export function laneOf(o: Place, i: number): { x: number; z: number; turn: number } {
  const out = o.yaw + 0.5 + (i * Math.PI) / 3;
  const { r, aslant } = SEVEN;
  return { x: o.x + Math.sin(out) * r, z: o.z + Math.cos(out) * r, turn: out + Math.PI + aslant };
}
/** Where he himself is on his way over, `a` seconds after the sword went in; `path` holds where he left. */
export function vaultWay(o: Place & { path: readonly number[] }, a: number): { x: number; z: number } {
  return vaulted('Seven', SEVEN.stabs + a, { x: o.path[0], z: o.path[1] }, o, o.yaw);
}
export function vaulted(
  clip: string,
  t: number,
  left: { x: number; z: number },
  aim: { x: number; z: number },
  yaw: number,
): { x: number; z: number } {
  const [from, to] = VAULTS[clip];
  const u = Math.min(1, Math.max(0, (t - from) / (to - from)));
  const w = u * u * (3 - 2 * u);
  const [x, z] = [aim.x - Math.sin(yaw) * VAULT_AHEAD, aim.z - Math.cos(yaw) * VAULT_AHEAD];
  return { x: left.x + (x - left.x) * w, z: left.z + (z - left.z) * w };
}
const seven: Blow = (m, k) => {
  const { x, z } = m.aim;
  const { final, again } = SEVEN;
  if (k) {
    comeDown(m, final, SEVEN.burst);
    after(m, again.wait, () => {
      for (const p of preyNear(x, z, final)) mangle(p, D * again.share);
    });
    return;
  }
  const o = m.own(omen('seven', x, groundY(x, z), z, m.yaw, final, [m.x, m.z]));
  lightFacet(m, preyNear(x, z, final).length);
  for (const [i, at] of SEVEN.strikes.entries())
    after(m, at, () => {
      const lane = laneOf(o, i);
      for (const p of preyNear(x, z, SEVEN.long)) {
        if (!inStrip(p, lane.x, lane.z, lane.turn, 0, SEVEN.long, SEVEN.half)) continue;
        holdPrey(p, 0.35);
        mangle(p, D * SEVEN.share);
      }
    });
};
export const SUN_LAND: Readonly<Record<string, Blow>> = {
  Reap: reap,
  Flash: flash,
  Pyre: pyre,
  Blades: blades,
  Seven: seven,
};
export function chooseSun(m: FallenEmperor, mark: Prey): SunMove | undefined {
  const d = m.distance(mark);
  if (Math.abs(m.bearing(mark)) > 0.4) return undefined;
  const can = (move: SunMove) => m.waits(move) <= 0;
  if (can('Seven') && d < 24 && worth(preyNear(mark.x, mark.z, SEVEN.final)) >= 7) return 'Seven';
  if (can('Flash') && d > 7 && d < FLASH.far) return 'Flash';
  if (can('Blades') && d > 6 && d < 22) return 'Blades';
  if (can('Pyre') && d > 3 && d < 20) return 'Pyre';
  return d < REAP.to * 0.7 ? 'Reap' : undefined;
}
