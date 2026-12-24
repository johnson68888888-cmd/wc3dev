// What the fallen emperor's moves do when they land, and which of them he picks. What he
// does once he is awake is in sun-acts.ts.
import {
  CLEAVE,
  ECLIPSE,
  type EclipseMove,
  FACETS,
  NIGHT_RIFT,
  QUILLS,
  STAR_STEP,
  SUNDER,
} from '../data/calamity-eclipse.ts';
import type { SunMove } from '../data/calamity-sun.ts';
import { after, deed, omen } from './arena.ts';
import { ahead, flankOf, lightFacet, run, worth } from './cut-kit.ts';
import type { FallenEmperor } from './eclipse.ts';
import { floorY } from './lens.ts';
import { holdPrey, mangle, type Prey, preyNear, throwPrey, tossPrey } from './prey.ts';
import { inStrip } from './strip.ts';
import { chooseSun, SUN_LAND } from './sun-acts.ts';

const { dmg: D } = ECLIPSE;
const swept = (m: FallenEmperor): Prey[] =>
  preyNear(m.x, m.z, CLEAVE.reach).filter((p) => Math.abs(m.bearing(p)) < CLEAVE.fan + p.r / 8);
function cleave(m: FallenEmperor): void {
  const armed = m.facets >= FACETS.full;
  const { x, z, yaw } = m;
  m.own(omen('cleft', x, floorY(x, z), z, yaw, CLEAVE.reach));
  const list = swept(m);
  for (const p of list) {
    throwPrey(p, Math.cos(yaw), -Math.sin(yaw), 1.4);
    mangle(p, D * CLEAVE.share);
  }
  after(m, CLEAVE.breaks, airBreaks);
  if (!armed) return;
  m.facets = 0;
  const far = CLEAVE.reach + FACETS.longer;
  omen('sliver', x, floorY(x, z), z, yaw, far);
  after(m, 0.12, sliver);
}
const airBreaks = deed('cleave-breaks', (m: FallenEmperor) => {
  for (const p of swept(m)) mangle(p, D * CLEAVE.shards);
});
const sliver = deed('cleave-sliver', (m: FallenEmperor) => {
  for (const p of ahead(m, 2, CLEAVE.reach + FACETS.longer, FACETS.half)) mangle(p, D * FACETS.share);
});
function rift(m: FallenEmperor): void {
  m.own(omen('rift', m.x, floorY(m.x, m.z), m.z, m.yaw, 1));
  lightFacet(m, ahead(m, NIGHT_RIFT.from, NIGHT_RIFT.to, NIGHT_RIFT.half).length);
  run(m, NIGHT_RIFT, 'rift');
  const wait = NIGHT_RIFT.over + NIGHT_RIFT.stand;
  run(m, { ...NIGHT_RIFT, over: 0.1 }, 'crumble', wait);
}
/** Turn and distance of blade `i` of wing pair `k`: the upper pairs throw farther, no two lanes lie on each other. */
export function quillLane(k: number, i: number): { turn: number; far: number } {
  const side = i % 2 ? 1 : -1;
  const n = i >> 1;
  const turn = side * (QUILLS.gap + QUILLS.step * (n + (k % 3) / 3));
  return { turn, far: QUILLS.far - (QUILLS.far - QUILLS.near) * ((k + n * 0.55) / 4.2) };
}
function quills(m: FallenEmperor, k: number): void {
  if (k === 0) m.own(omen('quills', m.x, floorY(m.x, m.z), m.z, m.yaw, 3));
  const back = k === 3;
  const volleys = back ? [0, 1, 2] : [k];
  const met = new Map<number, number>();
  for (const v of volleys)
    for (let i = 0; i < QUILLS.each * 2; i++) after(m, QUILLS.flight * 0.7, quill, v, i, met, k === 0);
}
/** Blade `i` of pair `v` on its way out or home; `met`: how often this volley has cut whom. */
const quill = deed('quill', (m: FallenEmperor, v: number, i: number, met: Map<number, number>, first: boolean) => {
  const fresh = met.size === 0;
  const { turn, far } = quillLane(v, i);
  for (const p of preyNear(m.x, m.z, far + 1)) {
    const n = met.get(p.key) ?? 0;
    if (n >= QUILLS.most || !inStrip(p, m.x, m.z, m.yaw + turn, 4, far, QUILLS.half)) continue;
    met.set(p.key, n + 1);
    mangle(p, D * QUILLS.share);
  }
  if (fresh && first) lightFacet(m, met.size);
});
function starfall(m: FallenEmperor, k: number): void {
  if (!k) {
    omen('leap', m.x, floorY(m.x, m.z), m.z, m.yaw, 1);
    return;
  }
  const { x, z } = m.aim;
  m.own(omen('crater', x, floorY(x, z), z, m.yaw, STAR_STEP.r));
  const list = preyNear(x, z, STAR_STEP.r);
  lightFacet(m, list.length);
  for (const p of list) {
    const d = Math.hypot(p.x - x, p.z - z) || 1;
    throwPrey(p, (p.x - x) / d, (p.z - z) / d, 2);
    tossPrey(p, STAR_STEP.toss);
    holdPrey(p, 0.6);
    mangle(p, D * STAR_STEP.share);
  }
}
/** Whoever stands under one of the two panes; nobody on the seam. */
function under(m: FallenEmperor): Prey[] {
  const { from, to, safe, wide } = SUNDER;
  const [s, c] = [Math.sin(m.yaw), Math.cos(m.yaw)];
  return ahead(m, from, to, wide).filter((p) => Math.abs((p.x - m.x) * c - (p.z - m.z) * s) > safe + p.r);
}
function sunder(m: FallenEmperor, k: number): void {
  if (k) return;
  const { x, z, yaw } = m;
  m.own(omen('sunder', x, floorY(x, z), z, yaw, 1));
  const list = ahead(m, SUNDER.from, SUNDER.to, SUNDER.half);
  lightFacet(m, list.length);
  for (const p of list) {
    holdPrey(p, 0.4);
    mangle(p, D * SUNDER.share);
  }
  after(m, SUNDER.slam, panesFall, x, z, yaw);
}
const panesFall = deed('sunder-panes', (m: FallenEmperor, x: number, z: number, yaw: number) => {
  for (const p of under(m)) {
    const side = flankOf(p, x, z, yaw);
    throwPrey(p, -Math.cos(yaw) * side, Math.sin(yaw) * side, 1.5);
    holdPrey(p, 0.8);
    mangle(p, D * SUNDER.pane);
  }
});
const LAND: Readonly<Record<string, (m: FallenEmperor, k: number) => void>> = {
  Cleave: cleave,
  Rift: rift,
  Quills: quills,
  Starfall: starfall,
  Sunder: sunder,
  Birth(m, k) {
    if (k !== 2) return;
    const [x, , z] = m.spot([8, 0, 0]);
    omen('crater', x, floorY(x, z), z, m.yaw, STAR_STEP.r);
  },
};
export const landCut = (m: FallenEmperor, k: number): void => (LAND[m.clip] ?? SUN_LAND[m.clip])?.(m, k);

/** Seconds into the second half of his waking at which he tries the blade. */
const TRIES = 2.36;
/** His second form throws everybody back once, and hurts nobody. */
export function duringCut(m: FallenEmperor, was: number): void {
  const at = (t: number) => was < t && m.t >= t;
  const here = [m.x, floorY(m.x, m.z), m.z, m.yaw, 1] as const;
  if (m.clip === 'Shroud' && at(0.03)) m.own(omen('shroud', ...here));
  if (m.clip === 'Arise' && at(TRIES)) {
    omen('arise', ...here);
    for (const p of preyNear(m.x, m.z, 9)) {
      const d = Math.hypot(p.x - m.x, p.z - m.z) || 1;
      throwPrey(p, (p.x - m.x) / d, (p.z - m.z) / d, 4);
    }
  }
}
/** The best of what is ready, by whom it would catch. */
export function chooseCut(m: FallenEmperor, mark: Prey): EclipseMove | SunMove | undefined {
  if (m.awake) return chooseSun(m, mark);
  const d = m.distance(mark);
  if (Math.abs(m.bearing(mark)) > 0.4) return undefined;
  const can = (move: EclipseMove) => m.waits(move) <= 0;
  if (can('Sunder') && worth(ahead(m, SUNDER.from, SUNDER.to, SUNDER.wide)) >= 7) return 'Sunder';
  if (can('Starfall') && d > 9 && d < STAR_STEP.far) return 'Starfall';
  if (can('Quills') && d > 6 && d < QUILLS.far * 0.8) return 'Quills';
  if (can('Rift') && d > 3 && d < NIGHT_RIFT.to * 0.75) return 'Rift';
  return d < CLEAVE.reach * 0.8 ? 'Cleave' : undefined;
}
