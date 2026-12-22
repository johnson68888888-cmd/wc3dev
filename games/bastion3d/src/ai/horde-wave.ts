// A commander's wave (design/faction-ai.md 6.3): the brain picks the sides when the wave starts, then each queued
// zombie goes to a main side by its share, or to the feint, which all arrives in the first part of the wave and does
// not wait. Mains hold at their rally line until they charge (ai/horde.ts). Same zombie count as fixed waves.

import { HORDE } from '../data/ai.ts';
import { WAVE_DEF as W } from '../data/game.ts';
import { INDUSTRY } from '../data/horde-industry.ts';
import { G } from '../sim/game-state.ts';
import { SR } from '../sim/sim-rng.ts';
import { PER_WAVE } from '../zombies/squads.ts';
import type { ZType } from '../zombies/zombies.ts';
import { Z } from '../zombies/zombies.ts';
import { think } from './brain.ts';
import { HORDE_BRAIN, PLANNING } from './horde.ts';
import { openSides } from './horde-cmd.ts';
import { rallyFor, senseSeen, senseSides } from './horde-sense.ts';
import { horde, hordeRow, hordeTier } from './horde-state.ts';
import { nestTroops } from './horde-troops.ts';

/** The wave being queued (module scratch, refilled by hordePlan; nothing here outlives startWave). */
const P = {
  mains: [] as number[],
  share: [] as number[],
  slot: [] as number[],
  cnt: [] as number[],
  feint: -1,
  feintSlot: -1,
  feintCnt: 0,
  n: 0,
};

/** Each main's share: one side all, two sides HORDE.mainShare and the rest, the final wave by rank above a floor. */
function shares(n: number, final: boolean): number[] {
  if (n === 1) return [1];
  if (!final) return [HORDE.mainShare, 1 - HORDE.mainShare];
  const ranks = (n * (n + 1)) / 2;
  return Array.from({ length: n }, (_, r) => HORDE.finalFloor + ((1 - n * HORDE.finalFloor) * (n - r)) / ranks);
}

/** The feint side: opposite the main side when that is open and free, else the lowest ranked side left. */
function feintSide(ranked: readonly number[], nMain: number): number {
  const opp = (ranked[0] as number) ^ 1;
  const rest = ranked.slice(nMain);
  return rest.includes(opp) ? opp : (rest[rest.length - 1] as number);
}

function resetSlot(slot: number, side: number, hold: boolean): void {
  const h = horde();
  if (!h) return;
  for (let i = 0; i < Z.n; i++) if (Z.sq[i] === slot + 1) Z.sq[i] = 0; // a squad from waves ago walks on
  const s = h.sq[slot];
  s.side = side;
  s.hold = hold;
  s.rally = hold ? rallyFor(side) : -1;
  s.t = -1;
}

/** Full factions plan at warning time, so the nests can gather for the same main side. */
export function hordePrepare(k: number): void {
  if (horde()?.full) pickSidesForWave(k);
}

function pickSidesForWave(k: number): void {
  const h = horde();
  if (!h) return;
  senseSeen(h);
  h.picks.length = 0;
  PLANNING.wave = k;
  think(HORDE_BRAIN);
  PLANNING.wave = 0;
  if (!h.full) return;
  h.prepared = k;
  nestTroops(k);
  G.spawnQ.sort((a, b) => a.t - b.t);
}

/** Picks the sides of wave k and its squads; returns the sides the wave comes from (feint included), or null when
 *  the commander is off. */
export function hordePlan(k: number, final: boolean): readonly number[] | null {
  const h = horde();
  if (!h) return null;
  if (h.prepared !== k) pickSidesForWave(k);
  const ranked = h.picks.length ? [...h.picks] : [...openSides()];
  const nMain = final
    ? ranked.length
    : k >= W.twoSidesFrom && ranked.length > 1 && INDUSTRY.fronts[hordeTier()] > 1
      ? 2
      : 1;
  P.mains = ranked.slice(0, nMain);
  P.share = shares(nMain, final);
  P.cnt = P.mains.map(() => 0);
  P.n = 0;
  P.feintCnt = 0;
  const base = ((k - 1) % HORDE.waveSlots) * PER_WAVE;
  const feint =
    !final &&
    k >= HORDE.feintFrom &&
    ranked.length > nMain &&
    nMain < INDUSTRY.fronts[hordeTier()] &&
    SR.ai() < hordeRow().feint;
  P.feint = feint ? feintSide(ranked, nMain) : -1;
  senseSides(h);
  P.slot = P.mains.map((side, j) => {
    resetSlot(base + j, side, hordeTier() >= 2 || G.rules.horde === 'commander');
    return base + j;
  });
  P.feintSlot = feint ? base + nMain : -1;
  if (feint) resetSlot(P.feintSlot, P.feint, false);
  h.last = P.mains[0] as number;
  return P.feint >= 0 ? [...P.mains, P.feint] : [...P.mains];
}

/** Main sides of the wave being queued, best first (elites and the boss come from these). */
export const planMains = (): readonly number[] => P.mains;

/** Queues zombie i of `total` in a commander's wave k. */
export function hordeQueue(i: number, total: number, type: number, spread: number, k: number): void {
  const f = HORDE.feintShare;
  if (P.feint >= 0 && Math.floor((i + 1) * f) > Math.floor(i * f)) {
    const t = G.time + (i / total) * spread * HORDE.feintSpread;
    G.spawnQ.push({ side: P.feint, type: type as ZType, t, elite: 0, wave: k, sq: P.feintSlot + 1 });
    P.feintCnt++;
    return;
  }
  let j = 0;
  let best = Number.NEGATIVE_INFINITY;
  for (let m = 0; m < P.mains.length; m++) {
    const owed = (P.share[m] as number) * (P.n + 1) - (P.cnt[m] as number);
    if (owed > best) {
      best = owed;
      j = m;
    }
  }
  P.cnt[j]++;
  P.n++;
  const t = G.time + (i / total) * spread;
  G.spawnQ.push({
    side: P.mains[j] as number,
    type: type as ZType,
    t,
    elite: 0,
    wave: k,
    sq: (P.slot[j] as number) + 1,
  });
}

/** Puts the wave's elites queued from index `from` into their side's squad; a main squad that got nobody walks on. */
export function hordeSeal(from: number): void {
  const q = G.spawnQ;
  for (let i = from; i < q.length; i++) {
    const s = q[i];
    const j = P.mains.indexOf(s.side);
    if (j >= 0 && s.sq === undefined) {
      s.sq = (P.slot[j] as number) + 1;
      P.cnt[j]++;
    }
  }
  const h = horde();
  if (!h) return;
  for (let j = 0; j < P.mains.length; j++) if (!P.cnt[j]) h.sq[P.slot[j] as number].hold = false;
}
