// What the pale widow's moves do when they land, and which of them she picks.
import { BAT_SWAP, SHOWER, TALONS, VIGIL, WIDOW, type WidowMove } from '../data/calamity-widow.ts';
import { after, deed, omen } from './arena.ts';
import { worth } from './cut-kit.ts';
import { floorY } from './lens.ts';
import { alivePrey, holdPrey, mangle, type Prey, preyNear, tossPrey } from './prey.ts';
import type { PaleWidow } from './widow.ts';
import { bloodlet, callIn, drivePrey, spotsOf } from './widow-kit.ts';

const { sin, cos, hypot, abs } = Math;
/** Everybody before her hand. */
const clawed = (m: PaleWidow): Prey[] => preyNear(m.x, m.z, TALONS.reach).filter((p) => abs(m.bearing(p)) < TALONS.fan);
/** `path` of a claw: which hand's way it goes (1 to her right), and how big its marks are. */
function talons(m: PaleWidow, k: number): void {
  const [x, , z] = [m.x, 0, m.z];
  if (k < 2) {
    m.own(omen('claw', x, floorY(x, z), z, m.yaw, TALONS.reach, [k ? -1 : 1, 1, k ? 0.42 : 0.66]));
    for (const p of clawed(m)) {
      drivePrey(p, x, z, 0.5);
      bloodlet(p, TALONS.share);
    }
    return;
  }
  const list = clawed(m);
  m.own(omen('clench', x, floorY(x, z), z, m.yaw, TALONS.reach, spotsOf(list)));
  callIn(m, list);
  for (const p of list)
    if (alivePrey(p)) {
      tossPrey(p, 1.2);
      mangle(p, WIDOW.dmg * TALONS.opens);
    }
}
/** Middle of shower `i`: one short, one on, one beyond the crowd. */
export function showerAt(m: { x: number; z: number; aim: { x: number; z: number } }, i: number): [number, number] {
  const [dx, dz] = [m.aim.x - m.x, m.aim.z - m.z];
  const d = hypot(dx, dz) || 1;
  const by = (i - 1) * SHOWER.step;
  return [m.aim.x + (dx / d) * by, m.aim.z + (dz / d) * by];
}
function shower(m: PaleWidow): void {
  const at = Array.from({ length: SHOWER.falls }, (_, i) => showerAt(m, i));
  const [x, y, z] = m.spot([1, 17, 1]);
  m.own(omen('shower', x, y, z, m.yaw, SHOWER.r, at.flat()));
  for (const [i, [px, pz]] of at.entries()) {
    const wait = SHOWER.first + SHOWER.beat * i;
    after(m, wait, rainFalls, px, pz);
    after(m, wait + SHOWER.thorns + 0.5, thornsBreak, px, pz);
  }
}
const rainFalls = deed('shower-falls', (_m: PaleWidow, x: number, z: number) => {
  for (const p of preyNear(x, z, SHOWER.r)) {
    holdPrey(p, 0.35);
    bloodlet(p, SHOWER.share);
  }
});
const thornsBreak = deed('shower-thorns', (_m: PaleWidow, x: number, z: number) => {
  for (const p of preyNear(x, z, SHOWER.r)) bloodlet(p, SHOWER.thorns);
});
function swap(m: PaleWidow, k: number): void {
  if (k) return;
  const { x, z } = m;
  const to = refuge(m);
  m.own(omen('bats', x, floorY(x, z), z, m.yaw, BAT_SWAP.crosses, to));
  after(m, 0.12, batsBite, x, z);
  after(m, 0.24, regathers, to);
}
const batsBite = deed('swap-bites', (_m: PaleWidow, x: number, z: number) => {
  for (const p of preyNear(x, z, BAT_SWAP.r)) {
    drivePrey(p, x, z, 1);
    bloodlet(p, BAT_SWAP.share);
  }
});
const regathers = deed('swap-regathers', (m: PaleWidow, to: [number, number]) => {
  [m.x, m.z] = [m.px, m.pz] = to;
  if (m.mark) m.yaw = m.pyaw = Math.atan2(m.mark.x - m.x, m.mark.z - m.z);
});
/** Beside her coffin, or away from who presses her. */
function refuge(m: PaleWidow): [number, number] {
  const coffin = m.retinue.coffins.find((c) => !c.down);
  // the coffins stand in her own metres, whatever she reaches
  if (coffin) return [coffin.x / m.reach - sin(coffin.yaw) * 4, coffin.z / m.reach - cos(coffin.yaw) * 4];
  const { mark } = m;
  const back = mark ? Math.atan2(m.x - mark.x, m.z - mark.z) + 0.5 : m.yaw + Math.PI;
  return [m.x + sin(back) * BAT_SWAP.far, m.z + cos(back) * BAT_SWAP.far];
}
/** The court comes down on the place she chose. */
function vigil(m: PaleWidow): void {
  const { x, z } = m.aim;
  // where the drop hangs, and the hand that snaps
  const from = m.spot(m.clipOf().at?.[0] ?? [8, 12, 0]);
  const hand = m.spot([2.7, 12.7, -1.4]);
  m.own(omen('vigil', x, floorY(x, z), z, m.yaw, VIGIL.r, [...from, ...hand]));
  after(m, VIGIL.lands, spiresLand, x, z);
  after(m, VIGIL.breaks, courtBreaks, x, z);
}
const spiresLand = deed('vigil-lands', (_m: PaleWidow, x: number, z: number) => {
  for (const p of preyNear(x, z, VIGIL.r)) {
    holdPrey(p, 0.6);
    bloodlet(p, VIGIL.share);
  }
});
const courtBreaks = deed('vigil-breaks', (_m: PaleWidow, x: number, z: number) => {
  for (const p of preyNear(x, z, VIGIL.wave)) {
    drivePrey(p, x, z, 4);
    tossPrey(p, 2.5);
    bloodlet(p, VIGIL.burst);
  }
});
const LAND: Readonly<Record<string, (m: PaleWidow, k: number) => void>> = {
  Talons: talons,
  Shower: shower,
  Summon(m) {
    m.retinue.call(m);
  },
  Swap: swap,
  Banquet(m, k) {
    if (!k) vigil(m);
  },
  Redden(m) {
    m.own(omen('bud', m.x, floorY(m.x, m.z), m.z, m.yaw, 1));
  },
};
export const landWidow = (m: PaleWidow, k: number): void => LAND[m.clip]?.(m, k);
/** The best of what is ready, by whom it would catch. */
export function chooseWidow(m: PaleWidow, mark: Prey): WidowMove | undefined {
  const d = m.distance(mark);
  const can = (move: WidowMove) => m.waits(move) <= 0;
  if (can('Swap') && preyNear(m.x, m.z, BAT_SWAP.r).length >= 4) return 'Swap';
  if (abs(m.bearing(mark)) > 0.4) return undefined;
  if (can('Summon') && d < 30) return 'Summon';
  if (can('Banquet') && d < 24 && worth(preyNear(mark.x, mark.z, VIGIL.r)) >= 8) return 'Banquet';
  if (can('Shower') && d < SHOWER.far && worth(preyNear(mark.x, mark.z, SHOWER.r)) >= 3) return 'Shower';
  return d < TALONS.reach * 0.75 ? 'Talons' : undefined;
}
