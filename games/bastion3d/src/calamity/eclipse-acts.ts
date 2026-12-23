// What the fallen emperor's moves do when they land, and which of them he picks. Once awake each has one part more.
import {
  CLEAVE,
  ECLIPSE,
  type EclipseMove,
  FACETS,
  NIGHT_RIFT,
  QUILLS,
  reachOf,
  STAR_STEP,
  SUNDER,
} from '../data/calamity-eclipse.ts';
import { groundY } from '../world/heights.ts';
import { after, omen } from './arena.ts';
import type { FallenEmperor } from './eclipse.ts';
import { holdPrey, mangle, type Prey, preyNear, throwPrey, tossPrey } from './prey.ts';
import { inStrip } from './strip.ts';

const { dmg: D } = ECLIPSE;
const who = (p: Prey): object => p.s ?? p.b ?? p;
/** The first blow of a cast that meets somebody lights a facet. */
function lit(m: FallenEmperor, met: number): void {
  if (met) m.facets = Math.min(FACETS.full, m.facets + 1);
}
const ahead = (m: FallenEmperor, from: number, to: number, half: number): Prey[] =>
  preyNear(m.x, m.z, to + 2).filter((p) => inStrip(p, m.x, m.z, m.yaw, from, to, half));
const swept = (m: FallenEmperor): Prey[] =>
  preyNear(m.x, m.z, reachOf(m.awake)).filter((p) => Math.abs(m.bearing(p)) < CLEAVE.fan + p.r / 8);
/** Away from the line ahead of (x, z), to the side p is on: 1 his right, -1 his left. */
function sideOf(p: Prey, x: number, z: number, yaw: number): number {
  return (p.x - x) * Math.cos(yaw) - (p.z - z) * Math.sin(yaw) > 0 ? -1 : 1;
}
function cleave(m: FallenEmperor): void {
  const armed = m.facets >= FACETS.full;
  const { x, z, yaw } = m;
  m.own(omen('cleft', x, groundY(x, z), z, yaw, reachOf(m.awake), [m.awake ? 1 : 0]));
  const list = swept(m);
  for (const p of list) {
    throwPrey(p, Math.cos(yaw), -Math.sin(yaw), 1.4);
    mangle(p, D * CLEAVE.share);
  }
  after(m, CLEAVE.breaks, () => {
    for (const p of swept(m)) mangle(p, D * CLEAVE.shards);
  });
  if (!armed) return;
  m.facets = 0;
  const far = reachOf(m.awake) + FACETS.longer;
  omen('sliver', x, groundY(x, z), z, yaw, far, [m.awake ? 1 : 0]);
  after(m, 0.12, () => {
    for (const p of ahead(m, 2, far, FACETS.half)) mangle(p, D * FACETS.share);
  });
}
/** Runs along the strip ahead of (x, z) in four stretches, out or back; each body is met once. */
function run(
  m: FallenEmperor,
  way: { from: number; to: number; half: number; over: number; back?: boolean },
  strike: (p: Prey) => void,
  wait = 0,
  yaw = m.yaw,
  x = m.x,
  z = m.z,
): void {
  const met = new Set<object>();
  const step = (way.to - way.from) / 4;
  for (let i = 0; i < 4; i++)
    after(m, wait + (way.over * (i + 0.5)) / 4, () => {
      const near = way.from + step * (way.back ? 3 - i : i);
      for (const p of preyNear(x, z, way.to + 2)) {
        if (met.has(who(p)) || !inStrip(p, x, z, yaw, near, near + step, way.half)) continue;
        met.add(who(p));
        strike(p);
      }
    });
}
function rift(m: FallenEmperor): void {
  const { awake } = m;
  m.own(omen('rift', m.x, groundY(m.x, m.z), m.z, m.yaw, 1, [awake ? 1 : 0]));
  lit(m, ahead(m, NIGHT_RIFT.from, NIGHT_RIFT.to, NIGHT_RIFT.half).length);
  run(m, NIGHT_RIFT, (p) => {
    tossPrey(p, 2);
    mangle(p, D * NIGHT_RIFT.share);
  });
  const wait = NIGHT_RIFT.over + NIGHT_RIFT.stand;
  if (awake)
    run(m, { ...NIGHT_RIFT, over: NIGHT_RIFT.shuts, back: true }, (p) => mangle(p, D * NIGHT_RIFT.again), wait);
  else run(m, { ...NIGHT_RIFT, over: 0.1 }, (p) => mangle(p, D * NIGHT_RIFT.burst), wait);
}
/** Turn and distance of blade `i` of wing pair `k`: the upper pairs throw farther, no two lanes lie on each other. */
export function quillLane(k: number, i: number): { turn: number; far: number } {
  const side = i % 2 ? 1 : -1;
  const n = i >> 1;
  const turn = side * (QUILLS.gap + QUILLS.step * (n + (k % 3) / 3));
  return { turn, far: QUILLS.far - (QUILLS.far - QUILLS.near) * ((k + n * 0.55) / 4.2) };
}
function quills(m: FallenEmperor, k: number): void {
  const pairs = m.awake ? 5 : 3;
  if (k === 0) m.own(omen('quills', m.x, groundY(m.x, m.z), m.z, m.yaw, pairs));
  const back = k === 3;
  const volleys = back ? [0, 1, 2, 3, 4].slice(0, pairs) : k === 2 && m.awake ? [2, 3, 4] : [k];
  const met = new Map<object, number>();
  for (const v of volleys)
    for (let i = 0; i < QUILLS.each * 2; i++)
      after(m, QUILLS.flight * 0.7, () => {
        const fresh = met.size === 0;
        quill(m, v, i, met);
        if (fresh && k === 0) lit(m, met.size);
      });
}
/** Blade `i` of pair `v` on its way out or home; `met`: how often this volley has cut whom. */
function quill(m: FallenEmperor, v: number, i: number, met: Map<object, number>): void {
  const { turn, far } = quillLane(v, i);
  for (const p of preyNear(m.x, m.z, far + 1)) {
    const n = met.get(who(p)) ?? 0;
    if (n >= QUILLS.most || !inStrip(p, m.x, m.z, m.yaw + turn, 4, far, QUILLS.half)) continue;
    met.set(who(p), n + 1);
    mangle(p, D * QUILLS.share);
  }
}
function starfall(m: FallenEmperor, k: number): void {
  if (!k) {
    omen('leap', m.x, groundY(m.x, m.z), m.z, m.yaw, 1, [m.awake ? 1 : 0]);
    return;
  }
  const { x, z } = m.aim;
  m.own(omen('crater', x, groundY(x, z), z, m.yaw, STAR_STEP.r, [m.awake ? 1 : 0]));
  const list = preyNear(x, z, STAR_STEP.r);
  lit(m, list.length);
  for (const p of list) {
    const d = Math.hypot(p.x - x, p.z - z) || 1;
    throwPrey(p, (p.x - x) / d, (p.z - z) / d, 2);
    tossPrey(p, STAR_STEP.toss);
    holdPrey(p, 0.6);
    mangle(p, D * STAR_STEP.share);
  }
  if (!m.awake) return;
  const { cracks } = STAR_STEP;
  after(m, cracks.wait, () => omen('thorns', x, groundY(x, z), z, m.yaw, 1));
  for (const side of [-1, 1])
    run(
      m,
      { ...cracks, over: 0.2 },
      (p) => {
        tossPrey(p, 1.8);
        mangle(p, D * cracks.share);
      },
      cracks.wait,
      m.yaw + (side * Math.PI) / 2,
      x,
      z,
    );
}
/** Whoever stands under one of the two panes; nobody on the seam. */
function under(m: FallenEmperor): Prey[] {
  const { from, to, safe, wide } = SUNDER;
  const [s, c] = [Math.sin(m.yaw), Math.cos(m.yaw)];
  return ahead(m, from, to, wide).filter((p) => Math.abs((p.x - m.x) * c - (p.z - m.z) * s) > safe + p.r);
}
function sunder(m: FallenEmperor, k: number): void {
  if (k) return;
  const { x, z, yaw, awake } = m;
  m.own(omen('sunder', x, groundY(x, z), z, yaw, 1, [awake ? 1 : 0]));
  const list = ahead(m, SUNDER.from, SUNDER.to, SUNDER.half);
  lit(m, list.length);
  for (const p of list) {
    holdPrey(p, 0.4);
    mangle(p, D * SUNDER.share);
  }
  after(m, SUNDER.slam, () => {
    for (const p of under(m)) {
      const side = sideOf(p, x, z, yaw);
      throwPrey(p, -Math.cos(yaw) * side, Math.sin(yaw) * side, 1.5);
      holdPrey(p, 0.8);
      mangle(p, D * SUNDER.pane);
    }
  });
  if (!awake) return;
  after(m, SUNDER.slam + SUNDER.spikes.wait, () => {
    omen('thorns', x, groundY(x, z), z, yaw, 1);
    for (const p of under(m)) {
      tossPrey(p, 3);
      mangle(p, D * SUNDER.spikes.share);
    }
  });
}
const LAND: Readonly<Record<string, (m: FallenEmperor, k: number) => void>> = {
  Cleave: cleave,
  Rift: rift,
  Quills: quills,
  Starfall: starfall,
  Sunder: sunder,
  Birth(m, k) {
    if (k !== 2) return;
    const [x, , z] = m.spot([8, 0, 0]);
    omen('crater', x, groundY(x, z), z, m.yaw, STAR_STEP.r, [0]);
  },
};
export const landCut = (m: FallenEmperor, k: number): void => LAND[m.clip]?.(m, k);

/** His second form throws everybody back once, and hurts nobody. */
export function duringCut(m: FallenEmperor, was: number): void {
  const at = (t: number) => was < t && m.t >= t;
  const here = [m.x, groundY(m.x, m.z), m.z, m.yaw, 1] as const;
  if (m.clip === 'Shroud' && at(0.03)) m.own(omen('shroud', ...here));
  if (m.clip === 'Arise' && at(0.28)) {
    omen('arise', ...here);
    for (const p of preyNear(m.x, m.z, 9)) {
      const d = Math.hypot(p.x - m.x, p.z - m.z) || 1;
      throwPrey(p, (p.x - m.x) / d, (p.z - m.z) / d, 4);
    }
  }
}
const WORTH = { man: 1, hero: 3, giant: 3, wall: 0.6 } as const;
const worth = (list: Prey[]): number => list.reduce((n, p) => n + WORTH[p.kind], 0);
/** The best of what is ready, by whom it would catch. */
export function chooseCut(m: FallenEmperor, mark: Prey): EclipseMove | undefined {
  const d = m.distance(mark);
  if (Math.abs(m.bearing(mark)) > 0.4) return undefined;
  const can = (move: EclipseMove) => m.waits(move) <= 0;
  if (can('Sunder') && worth(ahead(m, SUNDER.from, SUNDER.to, SUNDER.wide)) >= 7) return 'Sunder';
  if (can('Starfall') && d > 9 && d < STAR_STEP.far) return 'Starfall';
  if (can('Quills') && d > 6 && d < QUILLS.far * 0.8) return 'Quills';
  if (can('Rift') && d > 3 && d < NIGHT_RIFT.to * 0.75) return 'Rift';
  return d < reachOf(m.awake) * 0.8 ? 'Cleave' : undefined;
}
