// What the pale widow's moves do when they land, and which of them she picks.
import { BAT_SWAP, PARASOL, SHOWER, SUMMON, VIGIL, type WidowMove } from '../data/calamity-widow.ts';
import { groundY } from '../world/heights.ts';
import { after, omen } from './arena.ts';
import { worth } from './cut-kit.ts';
import { alivePrey, holdPrey, type Prey, preyNear, tossPrey } from './prey.ts';
import type { PaleWidow } from './widow.ts';
import { bloodlet, callIn, drivePrey } from './widow-kit.ts';

const { sin, cos, hypot, abs } = Math;
/** The one she looks at first, then whoever else is before her. */
const beaded = (m: PaleWidow): Prey[] =>
  preyNear(m.x, m.z, PARASOL.reach)
    .filter((p) => abs(m.bearing(p)) < PARASOL.fan)
    .sort((a, b) => abs(m.bearing(a)) - abs(m.bearing(b)))
    .slice(0, PARASOL.most);
function parasol(m: PaleWidow): void {
  const list = beaded(m);
  const [x, y, z] = m.spot(m.clipOf().at?.[0] ?? [6, 10, 0]);
  m.own(
    omen(
      'needles',
      x,
      y,
      z,
      m.yaw,
      PARASOL.flight,
      list.flatMap((p) => [p.x, p.z]),
    ),
  );
  after(m, PARASOL.flight, () => {
    const still = list.filter(alivePrey);
    callIn(m, still);
    for (const p of still) if (alivePrey(p)) bloodlet(p, p === list[0] ? PARASOL.first : PARASOL.share);
  });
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
    after(m, wait, () => {
      for (const p of preyNear(px, pz, SHOWER.r)) {
        holdPrey(p, 0.35);
        bloodlet(p, SHOWER.share);
      }
    });
    after(m, wait + SHOWER.thorns + 0.5, () => {
      for (const p of preyNear(px, pz, SHOWER.r)) bloodlet(p, SHOWER.thorns);
    });
  }
}
function swap(m: PaleWidow, k: number): void {
  if (k) return;
  const { x, z } = m;
  const to = refuge(m);
  m.own(omen('bats', x, groundY(x, z), z, m.yaw, BAT_SWAP.crosses, to));
  after(m, 0.12, () => {
    for (const p of preyNear(x, z, BAT_SWAP.r)) {
      drivePrey(p, x, z, 1);
      bloodlet(p, BAT_SWAP.share);
    }
  });
  after(m, 0.24, () => {
    [m.x, m.z] = [m.px, m.pz] = to;
    if (m.mark) m.yaw = m.pyaw = Math.atan2(m.mark.x - m.x, m.mark.z - m.z);
  });
}
/** Beside her coffin, or away from who presses her. */
function refuge(m: PaleWidow): [number, number] {
  const { coffin } = m.retinue;
  if (coffin && !coffin.down) return [coffin.x - sin(coffin.yaw) * 4, coffin.z - cos(coffin.yaw) * 4];
  const { mark } = m;
  const back = mark ? Math.atan2(m.x - mark.x, m.z - mark.z) + 0.5 : m.yaw + Math.PI;
  return [m.x + sin(back) * BAT_SWAP.far, m.z + cos(back) * BAT_SWAP.far];
}
/** The court comes down on the place she chose; both forms begin so. */
export function vigil(m: PaleWidow): void {
  const { x, z } = m.aim;
  // where the drop hangs, and the hand that snaps
  const from = m.spot(m.clipOf().at?.[0] ?? [8, 12, 0]);
  const hand = m.spot(m.awake ? [3.6, 17, -1.9] : [2.7, 12.7, -1.4]);
  m.own(omen('vigil', x, groundY(x, z), z, m.yaw, VIGIL.r, [...from, ...hand, m.awake ? 1 : 0]));
  after(m, VIGIL.lands, () => {
    for (const p of preyNear(x, z, VIGIL.r)) {
      holdPrey(p, 0.6);
      bloodlet(p, VIGIL.share);
    }
  });
  if (!m.awake)
    after(m, VIGIL.breaks, () => {
      for (const p of preyNear(x, z, VIGIL.wave)) {
        drivePrey(p, x, z, 4);
        tossPrey(p, 2.5);
        bloodlet(p, VIGIL.burst);
      }
    });
}
const LAND: Readonly<Record<string, (m: PaleWidow, k: number) => void>> = {
  Parasol: parasol,
  Shower: shower,
  Summon(m) {
    const [x, , z] = m.spot([SUMMON.ahead, 0, -SUMMON.aside]);
    m.retinue.call(x, z, m.yaw);
  },
  Swap: swap,
  Banquet(m, k) {
    if (!k) vigil(m);
  },
  Redden(m) {
    m.own(omen('redden', m.x, groundY(m.x, m.z), m.z, m.yaw, 1));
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
  return d < PARASOL.reach * 0.8 ? 'Parasol' : undefined;
}
