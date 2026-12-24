// What the blows of the eclipsed god do, and which of them he picks.
import { ECLIPSE, FACETS } from '../data/calamity-eclipse.ts';
import { BLADES, FLASH, PYRE, REAP, SEVEN, type SunMove, VAULTS } from '../data/calamity-sun.ts';
import { after, deed, omen } from './arena.ts';
import { ahead, lightFacet, run, worth } from './cut-kit.ts';
import type { FallenEmperor } from './eclipse.ts';
import { floorY } from './lens.ts';
import { dragPrey, holdPrey, mangle, type Prey, preyNear, throwPrey, tossPrey } from './prey.ts';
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
  omen('reap', x, floorY(x, z), z, yaw, wide, [k]);
  const strip = { ...REAP, half: REAP.half * wide };
  run(m, strip, 'crescent', 0, wide);
  run(m, strip, 'embers', REAP.burns.wait);
};
/** Which way cut `i` crosses the circle, as an angle from the way he came. */
export const flashTurn = (i: number): number => ((i * 1.93 + 0.5) % Math.PI) - Math.PI / 2;
const flashCut = deed('flash-cut', (m: FallenEmperor, x: number, z: number, i: number) => {
  const { r, half } = FLASH;
  for (const p of preyNear(x, z, r)) {
    if (!inStrip(p, x, z, m.yaw + flashTurn(i), -r, r, half)) continue;
    holdPrey(p, 0.35);
    mangle(p, D * FLASH.share);
  }
});
const flash: Blow = (m, k) => {
  const { x, z } = m.aim;
  const { r, cuts, first, beat } = FLASH;
  if (k) {
    omen('burst', x, floorY(x, z), z, m.yaw, r);
    for (const p of preyNear(x, z, r)) {
      blown(p, x, z, 2.5);
      tossPrey(p, 2.6);
      mangle(p, D * FLASH.burst);
    }
    return;
  }
  m.own(omen('flash', x, floorY(x, z), z, m.yaw, r, [m.x, m.z]));
  lightFacet(m, preyNear(x, z, r).length);
  for (let i = 0; i < cuts; i++) after(m, first + beat * i, flashCut, x, z, i);
};
/** Fire comes down for the `i`th time at (x, z). */
const pyreLands = deed('pyre-lands', (_m: FallenEmperor, x: number, z: number, i: number) => {
  const last = i === PYRE.hops ? PYRE.last : 0;
  for (const p of preyNear(x, z, PYRE.r + last * 2)) {
    tossPrey(p, 2 + last * 2);
    mangle(p, D * (PYRE.share + last));
  }
});
const pyre: Blow = (m) => {
  const { x, z, yaw } = m;
  const { turns, from, hop, hops, beat } = PYRE;
  m.own(omen('pyre', x, floorY(x, z), z, yaw, 1));
  lightFacet(m, ahead(m, from, from + hop * hops, 6).length);
  for (const turn of turns)
    for (let i = 1; i <= hops; i++) {
      const d = from + hop * i;
      after(m, beat * i, pyreLands, x + Math.sin(yaw + turn) * d, z + Math.cos(yaw + turn) * d, i);
    }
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
  omen('burst', x, floorY(x, z), z, m.yaw, r);
  for (const p of preyNear(x, z, r)) {
    tossPrey(p, 3.5);
    blown(p, x, z, 2.4);
    holdPrey(p, 0.6);
    mangle(p, D * share);
  }
}
const swordRains = deed('blades-rain', (m: FallenEmperor, x: number, z: number, i: number) => {
  for (const p of preyNear(...rainSpot(i, x, z, m.yaw), BLADES.hit)) {
    holdPrey(p, 0.3);
    mangle(p, D * BLADES.rains);
  }
});
const swordStands = deed('blades-stand', (m: FallenEmperor, x: number, z: number, i: number) => {
  const [px, pz] = ringSpot(i, x, z, m.yaw);
  for (const p of preyNear(px, pz, BLADES.half + 0.8)) {
    holdPrey(p, 0.4);
    mangle(p, D * BLADES.share);
  }
});
const blades: Blow = (m, k) => {
  const { x, z } = m.aim;
  const { n, r, first, beat } = BLADES;
  if (k === 2) comeDown(m, r + 1, BLADES.burst);
  if (k === 1) for (let i = 0; i < n; i++) after(m, rainAt(i), swordRains, x, z, i);
  if (k) return;
  m.own(omen('blades', x, floorY(x, z), z, m.yaw, r));
  lightFacet(m, preyNear(x, z, r + 1).length);
  for (let i = 0; i < n; i++) after(m, first + beat * ringOrder(i), swordStands, x, z, i);
};
type Place = Readonly<{ x: number; z: number; yaw: number }>;
/** Where shadow `i` stands up round `o`, and which way it cuts: past the middle, so that no two lanes are one. */
export function laneOf(o: Place, i: number): { x: number; z: number; turn: number } {
  const out = o.yaw + 0.5 + (i * Math.PI) / 3;
  const { r, aslant } = SEVEN;
  return { x: o.x + Math.sin(out) * r, z: o.z + Math.cos(out) * r, turn: out + Math.PI + aslant };
}
export function vaulted(
  clip: string,
  t: number,
  left: { x: number; z: number },
  aim: { x: number; z: number },
  yaw: number,
): { x: number; z: number } {
  const [from, to, ahead] = VAULTS[clip];
  const u = Math.min(1, Math.max(0, (t - from) / (to - from)));
  const w = u * u * (3 - 2 * u);
  const [x, z] = [aim.x - Math.sin(yaw) * ahead, aim.z - Math.cos(yaw) * ahead];
  return { x: left.x + (x - left.x) * w, z: left.z + (z - left.z) * w };
}
/** Those within `deep` metres of the line he cuts across the mark. */
const across = (m: FallenEmperor, deep: number): Prey[] => {
  const { x, z } = m.aim;
  return preyNear(x, z, SEVEN.wide + deep).filter((p) => inStrip(p, x, z, m.yaw, -deep, deep, SEVEN.wide));
};
function shadows(m: FallenEmperor): void {
  const { x, z } = m.aim;
  const { yaw } = m.own(omen('seven', x, floorY(x, z), z, m.yaw, SEVEN.wide, [m.x, m.z]));
  lightFacet(m, preyNear(x, z, SEVEN.r).length);
  for (const [i, at] of SEVEN.strikes.entries()) after(m, at, shadowCuts, { x, z, yaw }, i);
}
const shadowCuts = deed('seven-shadow', (_m: FallenEmperor, o: Place, i: number) => {
  const lane = laneOf(o, i);
  for (const p of preyNear(o.x, o.z, SEVEN.long)) {
    if (!inStrip(p, lane.x, lane.z, lane.turn, 0, SEVEN.long, SEVEN.half)) continue;
    holdPrey(p, 0.35);
    mangle(p, D * SEVEN.share);
  }
});
const seven: Blow = (m, k) => {
  const { x, z } = m.aim;
  if (k === 0) return shadows(m);
  if (k === 1) m.own(omen('sever', x, floorY(x, z), z, m.yaw, SEVEN.wide));
  for (const p of across(m, SEVEN.deep)) {
    holdPrey(p, k === 1 ? 0.4 : 0.6);
    if (k === 2) {
      const [s, c] = [Math.sin(m.yaw), Math.cos(m.yaw)];
      const side = (p.x - x) * s + (p.z - z) * c < 0 ? -1 : 1;
      tossPrey(p, 3.5);
      throwPrey(p, s * side, c * side, 4);
    }
    mangle(p, D * (k === 1 ? SEVEN.severs : SEVEN.slams));
  }
};
/** While the cut stands open it draws them in, the harder the nearer they are. */
export function duringSever(m: FallenEmperor, dt: number): void {
  const t = m.t - SEVEN.goes - SEVEN.cut;
  if (m.clip !== 'Seven' || t < SEVEN.opens || t > SEVEN.shuts) return;
  const { x, z } = m.aim;
  const [s, c] = [Math.sin(m.yaw), Math.cos(m.yaw)];
  for (const p of across(m, SEVEN.pulls)) {
    const off = (p.x - x) * s + (p.z - z) * c;
    const speed = SEVEN.drag * (1 - (0.7 * Math.abs(off)) / SEVEN.pulls);
    dragPrey(p, p.x - s * off, p.z - c * off, speed, dt);
  }
}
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
  if (can('Seven') && d < 26 && worth(preyNear(mark.x, mark.z, 12)) >= 7) return 'Seven';
  if (can('Flash') && d > 7 && d < FLASH.far) return 'Flash';
  if (can('Blades') && d > 6 && d < 22) return 'Blades';
  if (can('Pyre') && d > 3 && d < 20) return 'Pyre';
  return d < REAP.to * 0.7 ? 'Reap' : undefined;
}
