// What the bone emperor's moves do when they land, and which of them he picks. Every blow counts a victim once.
import {
  CAGE,
  CLAP,
  DECREE,
  EMPEROR,
  type EmperorMove,
  emperorClip,
  KNELL_WAVE,
  RAKE,
  TOLL,
  UPROOT,
} from '../data/calamity-emperor.ts';
import { after, deed, omen } from './arena.ts';
import type { BoneEmperor } from './emperor.ts';
import { floorY } from './lens.ts';
import { TOLLS } from './marks.ts';
import { dragPrey, holdPrey, mangle, type Prey, preyNear, throwPrey, tossPrey } from './prey.ts';
import { inStrip } from './strip.ts';

const { dmg: D } = EMPEROR;
const strip = (m: BoneEmperor): Prey[] => {
  const [x, , z] = m.spot([0, 0, -RAKE.side]);
  return preyNear(m.x, m.z, RAKE.far + 2).filter((p) => inStrip(p, x, z, m.yaw, RAKE.near, RAKE.far, RAKE.half));
};
/** A finger comes down: a body with a full count breaks. One stroke is counted for both fingers. */
function decree(m: BoneEmperor, k: number): void {
  const [x, , z] = m.spot(emperorClip('Decree').at?.[k] ?? [5, 0, 0]);
  omen('prick', x, floorY(x, z), z, m.yaw, 1 + k * 0.4);
  for (const p of preyNear(x, z, DECREE.r)) {
    let share: number = DECREE.shares[k];
    if (k && TOLLS.spend(p)) {
      share += p.kind === 'wall' ? TOLL.wall : TOLL.extra;
      omen('toll', p.x, floorY(p.x, p.z), p.z, m.yaw, 1);
    } else if (k) TOLLS.add(p);
    mangle(p, D * share);
  }
  if (k) lane(m, x, z);
}
/** The crack runs on from (x, z), a stretch at a time. */
function lane(m: BoneEmperor, x: number, z: number): void {
  const { wait, over } = DECREE.lane;
  const struck = new Set<number>();
  for (let i = 0; i < 4; i++) after(m, wait + (over * (i + 0.5)) / 4, crack, x, z, m.yaw, i, struck);
}
const crack = deed(
  'decree-crack',
  (_m: BoneEmperor, x: number, z: number, yaw: number, i: number, struck: Set<number>) => {
    const { from, to, half, share } = DECREE.lane;
    for (const p of preyNear(x, z, to + 1)) {
      if (struck.has(p.key) || !inStrip(p, x, z, yaw, from, from + ((to - from) * (i + 1)) / 4, half)) continue;
      struck.add(p.key);
      tossPrey(p, 1.6);
      mangle(p, D * share);
    }
  },
);
function rake(m: BoneEmperor): void {
  const [x, , z] = m.spot([0, 0, -RAKE.side]);
  m.own(omen('rake', x, floorY(x, z), z, m.yaw, 1));
  for (const p of strip(m)) {
    mangle(p, D * (p.kind === 'wall' ? RAKE.wall : RAKE.share));
    TOLLS.add(p);
  }
  const heap = m.spot([RAKE.heap, 0, -RAKE.side]);
  after(m, RAKE.burst, heapBursts, heap[0], heap[2]);
}
const heapBursts = deed('rake-burst', (_m: BoneEmperor, x: number, z: number) => {
  for (const p of preyNear(x, z, RAKE.r)) {
    tossPrey(p, 2.6);
    mangle(p, D * RAKE.blast);
  }
});
function cage(m: BoneEmperor, k: number): void {
  if (k) return;
  const { x, z } = m.aim;
  // it is his left that goes in
  const from = m.spot([4.4, 0, -3.5]);
  m.own(omen('cage', x, floorY(x, z), z, m.yaw, CAGE.r, [from[0], from[2]]));
  after(m, CAGE.shuts, cageShuts, x, z);
  after(m, CAGE.lasts, cageBursts, x, z);
}
const cageShuts = deed('cage-shuts', (_m: BoneEmperor, x: number, z: number) => {
  for (const p of preyNear(x, z, CAGE.r)) {
    dragPrey(p, x, z, 1.2, 1);
    holdPrey(p, CAGE.root);
    mangle(p, D * CAGE.share);
    TOLLS.add(p);
  }
});
const cageBursts = deed('cage-bursts', (_m: BoneEmperor, x: number, z: number) => {
  for (const p of preyNear(x, z, CAGE.r)) {
    tossPrey(p, CAGE.toss);
    mangle(p, D * CAGE.burst);
  }
});
function knell(m: BoneEmperor): void {
  m.own(omen('knell', m.x, floorY(m.x, m.z), m.z, m.yaw, 1));
  const [s, c] = [Math.sin(m.yaw), Math.cos(m.yaw)];
  for (const p of preyNear(m.x, m.z, CLAP.to + 2)) {
    if (!inStrip(p, m.x, m.z, m.yaw, CLAP.from, CLAP.to, CLAP.half)) continue;
    throwPrey(p, s, c, CLAP.push);
    tossPrey(p, 1.4);
    holdPrey(p, CLAP.daze);
    mangle(p, D * CLAP.share);
    TOLLS.add(p);
  }
  const [x, , z] = m.spot([KNELL_WAVE.ahead, 0, 0]);
  for (const wait of KNELL_WAVE.tolls) after(m, wait + KNELL_WAVE.over * 0.6, knellWave, x, z);
}
const knellWave = deed('knell-wave', (_m: BoneEmperor, x: number, z: number) => {
  for (const p of preyNear(x, z, KNELL_WAVE.r)) mangle(p, D * KNELL_WAVE.share);
});
const onSlab = (m: BoneEmperor, x: number, z: number, yaw: number, rim = 0): Prey[] =>
  preyNear(m.x, m.z, UPROOT.far + UPROOT.long + 4).filter((p) =>
    inStrip(p, x, z, yaw, -UPROOT.long - rim, UPROOT.long + rim, UPROOT.wide + rim),
  );
/** His fingers close on the ground: from here on the place is fixed. */
function uproot(m: BoneEmperor, k: number): void {
  if (k) return;
  const { yaw } = m;
  const { x, z } = m.aim;
  m.own(omen('uproot', x, floorY(x, z), z, yaw, 1, [m.x, m.z]));
  after(m, UPROOT.heave, slabHeaves, x, z, yaw);
  after(m, UPROOT.slam, slabFalls, x, z, yaw);
}
const slabHeaves = deed('slab-heaves', (m: BoneEmperor, x: number, z: number, yaw: number) => {
  for (const p of onSlab(m, x, z, yaw)) {
    if (p.kind === 'wall') continue;
    tossPrey(p, UPROOT.toss);
    holdPrey(p, 1);
    mangle(p, D * UPROOT.share);
  }
});
const slabFalls = deed('slab-falls', (m: BoneEmperor, x: number, z: number, yaw: number) => {
  const under = onSlab(m, x, z, yaw);
  const crushed = new Set(under.map((p) => p.key));
  for (const p of under) mangle(p, D * (p.kind === 'wall' ? UPROOT.wall : UPROOT.crush), true);
  for (const p of onSlab(m, x, z, yaw, UPROOT.rim)) if (!crushed.has(p.key)) mangle(p, D * UPROOT.spill);
});
const tread = (m: BoneEmperor, p: readonly number[], size: number): void => {
  const [x, , z] = m.spot(p);
  omen('tread', x, floorY(x, z), z, m.yaw, size);
};
const LAND: Readonly<Record<string, (m: BoneEmperor, k: number) => void>> = {
  Decree: decree,
  Rake: rake,
  Cage: cage,
  Knell: knell,
  Uproot: uproot,
  Birth(m, k) {
    if (k === 3) for (const side of [-4.3, 4.3]) tread(m, [4.1, 0, side], 1.5);
    else if (k > 0) {
      const [x, y, z] = m.spot([-2.7, 8.2 - k, k > 1 ? -4.2 : 4.2]);
      omen('grip', x, y, z, m.yaw, 1);
    }
  },
};
export const landStroke = (m: BoneEmperor, k: number): void => LAND[m.clip]?.(m, k);

const crossed = (m: BoneEmperor, was: number, at: number): boolean => was < at && m.t >= at;
export function duringStroke(m: BoneEmperor, was: number, dt: number): void {
  if (m.clip === 'Rake' && m.t > 1 && m.t < RAKE.until) {
    const [x, , z] = m.spot([RAKE.near, 0, -RAKE.side]);
    for (const p of strip(m)) dragPrey(p, x, z, RAKE.pull, dt);
  }
  if (m.clip !== 'Death') return;
  if (crossed(m, was, 1.75)) tread(m, [5.4, 0, -5.4], 1.2);
  if (crossed(m, was, 2.75)) tread(m, [3, 0, 0], 2.2);
}
const WORTH = { man: 1, hero: 3, giant: 3, wall: 0.6 } as const;
const worth = (list: Prey[]): number => list.reduce((n, p) => n + WORTH[p.kind], 0);

/** The best of what is ready, by whom it would catch. */
export function chooseStroke(m: BoneEmperor, mark: Prey): EmperorMove | undefined {
  const d = m.distance(mark);
  const can = (move: EmperorMove) => m.waits(move) <= 0;
  const round = worth(preyNear(m.x, m.z, CLAP.crowd));
  if (can('Knell') && round >= 4 && Math.abs(m.bearing(mark)) < 0.5) return 'Knell';
  if (Math.abs(m.bearing(mark)) > 0.5) return undefined;
  if (can('Uproot') && d > 8 && d < UPROOT.far && worth(preyNear(mark.x, mark.z, 7)) >= 5) return 'Uproot';
  if (can('Cage') && d > 7 && d < CAGE.far) return 'Cage';
  if (can('Rake') && d > 4 && d < RAKE.far * 0.85) return 'Rake';
  return d < DECREE.reach ? 'Decree' : undefined;
}
