// Regrowing trees in the view: a stump's instance (hidden when it was felled) comes back as a sapling at REGROW.sapling
// of full size and scales up to the full tree. The sim's treeRegrow event starts and ends each stage.
import { hideInstance, showInstance, yawMatrix } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { REGROW } from '../data/regrow.ts';
import { G } from '../sim/game-state.ts';
import { groundY } from '../world/heights.ts';
import { standing, stumps } from './tree-fall.ts';
import { regrowing } from './tree-regrow.ts';

/** Redraw a sapling when it has grown this much (of full size): each redraw re-uploads its forest cells. */
const STEP = 0.05;

interface Growing {
  c: number;
  from: number;
  dur: number;
  t: number;
  shown: number;
}
const growing: Growing[] = [];
const M = new THREE.Matrix4();

/** Draws the stump's tree at `frac` of full size. */
function draw(c: number, frac: number): void {
  const t = stumps.get(c);
  if (!t) return;
  yawMatrix(M.elements, 0, t.x, groundY(t.x, t.z), t.z, t.rot, t.s * frac);
  for (const cl of t.cells) showInstance(cl, t.id, M);
}

function start(c: number, from: number, dur: number): void {
  if (!stumps.has(c)) return;
  growing.push({ c, from, dur, t: 0, shown: from });
  draw(c, from);
}

function stop(c: number): void {
  const i = growing.findIndex((g) => g.c === c);
  if (i >= 0) growing.splice(i, 1);
}

/** Sim event: v > 0 a sapling sprouted and is full-grown in v s, 0 a tree stands again, < 0 the sapling was lost. */
export function treeRegrow(c: number, v: number): void {
  stop(c);
  const t = stumps.get(c);
  if (!t) return;
  if (v > 0) start(c, REGROW.sapling, v);
  else if (v === 0) {
    draw(c, 1);
    stumps.delete(c);
    standing.set(c, t);
  } else for (const cl of t.cells) hideInstance(cl, t.id);
}

/** After the forest is built: the sim's stumps and saplings take their instances back out of the standing forest. */
export function regrowViewReset(): void {
  growing.length = 0;
  for (const e of regrowing()) {
    const t = standing.get(e.c);
    if (!t) continue;
    standing.delete(e.c);
    stumps.set(e.c, t);
    for (const cl of t.cells) hideInstance(cl, t.id);
    const left = e.at - G.time;
    if (e.stage === 1) start(e.c, Math.max(REGROW.sapling, 1 - left / REGROW.grow[1]), Math.max(left, 1e-3));
  }
}

/** Per frame: grows the saplings by dt game seconds. */
export function regrowViewStep(dt: number): void {
  for (let i = 0; i < growing.length; i++) {
    const g = growing[i];
    g.t += dt;
    const frac = g.from + (1 - g.from) * Math.min(1, g.t / g.dur);
    if (frac - g.shown < STEP) continue;
    g.shown = frac;
    draw(g.c, frac);
  }
}
