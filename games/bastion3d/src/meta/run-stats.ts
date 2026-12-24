// Run statistics (the end screen's table and grade): one typed array fed by the sim where its events fire; saved and
// hashed with the game. Imports only leaves, so any sim module may call it.
import { GRADES, SCORE, WAVES } from '../data/game.ts';
import { QUALITY } from '../data/quality.ts';
import { MAX_WAVES } from '../data/rules.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';

/** Who dealt the damage now being applied (set by the code that starts a hit chain; `other` at each step start). */
export const SRC = { tower: 0, siege: 1, soldier: 2, hero: 3, skill: 4, other: 5 } as const;
export type Src = (typeof SRC)[keyof typeof SRC];
const SRC_COUNT = 6;
/** Where gold / wood came from (RUN slots goldBy / woodBy, index = IN value). */
export const IN = { eco: 0, camp: 1, elite: 2, sale: 3, refund: 4, other: 5 } as const;
export type In = (typeof IN)[keyof typeof IN];
export const IN_COUNT = 6;
/** Steps between peak-population samples. */
export const RUN_PERIOD = 20;

/** Slots of RUN: kills by source (index = SRC value), then these. */
export const RS = {
  /** damage dealt by the hero (shots and skills), damage taken by the hero (after armor) */
  dealt: SRC_COUNT,
  taken: SRC_COUNT + 1,
  goldIn: SRC_COUNT + 2,
  goldOut: SRC_COUNT + 3,
  woodIn: SRC_COUNT + 4,
  woodOut: SRC_COUNT + 5,
  built: SRC_COUNT + 6,
  lost: SRC_COUNT + 7,
  peakPop: SRC_COUNT + 8,
  /** gear dropped, per quality (data/quality.ts index) */
  item: SRC_COUNT + 9,
  /** buildings other than walls lost, per wave (index = G.wave: 0 before the first) */
  leak: SRC_COUNT + 9 + QUALITY.length,
  /** gold / wood earned per source (IN); each row group sums to goldIn / woodIn */
  goldBy: SRC_COUNT + 10 + QUALITY.length + WAVES,
  woodBy: SRC_COUNT + 10 + QUALITY.length + WAVES + IN_COUNT,
  /** extra leak slots for custom wave counts beyond classic WAVES (waves WAVES+1..MAX_WAVES) */
  extraLeak: SRC_COUNT + 10 + QUALITY.length + WAVES + IN_COUNT * 2,
} as const;
export const LEDGER_START = RS.extraLeak + (MAX_WAVES - WAVES);
export const LEDGER_SECONDS = 60;
const columns = [RS.goldIn, RS.goldOut, RS.woodIn, RS.woodOut, RS.goldBy + IN.refund, RS.woodBy + IN.refund];
const sampledAt = LEDGER_START + columns.length * (LEDGER_SECONDS + 1);
const RUN_SIZE = sampledAt + 1;

/** Leak counter index in RUN for wave w (0..MAX_WAVES). */
export const leakSlot = (w: number): number => (w <= WAVES ? RS.leak + w : RS.extraLeak + (w - WAVES - 1));

/** The counters of the game in progress. */
export const RUN = new Float64Array(RUN_SIZE);

let src: Src = SRC.other;
/** Somebody the hero has summoned deals it. */
let called = false;
let lastGold = 0;
let lastWood = 0;
/** Gains booked by `runGain` since the last settle, per source. */
const pendG = new Float64Array(IN_COUNT);
const pendW = new Float64Array(IN_COUNT);

const ofHero = (): boolean => src === SRC.hero || src === SRC.skill;
/** The hero deals it, by hand, by a skill or by those he summoned. */
export const byHero = (): boolean => called || ofHero();
export const setSrc = (s: Src, summoned = false): void => {
  src = s;
  called = summoned;
};

/** Zombie killed by the current source (also counts G.kills). */
export function runKill(): void {
  G.kills++;
  RUN[src]++;
}
/** The current source dealt `dmg` to a zombie. */
export function runDealt(dmg: number): void {
  if (ofHero()) RUN[RS.dealt] += dmg;
}
export function runTaken(dmg: number): void {
  RUN[RS.taken] += dmg;
}
export function runBuilt(): void {
  RUN[RS.built]++;
}
/** A building was destroyed in battle; a wall breach is no leak. */
export function runLost(wall: boolean): void {
  RUN[RS.lost]++;
  if (!wall) RUN[leakSlot(Math.min(G.wave, MAX_WAVES))]++;
}
export function runItem(quality: number): void {
  RUN[RS.item + quality]++;
}

/** Names the source of a gain at the place that pays it; the next `runSettle` books it under `by`. */
export function runGain(by: In, gold: number, wood: number): void {
  pendG[by] += gold;
  pendW[by] += wood;
}

/** Splits a rise of `d` over the pending gains of `pend`; what no one named goes to `other`. */
function spread(d: number, pend: Float64Array, slot: number): void {
  let named = 0;
  for (let k = 0; k < IN_COUNT; k++) {
    const v = Math.min(pend[k], d - named);
    if (v > 0) {
      RUN[slot + k] += v;
      named += v;
    }
    pend[k] = 0;
  }
  RUN[slot + IN.other] += d - named;
}

/** Books the change of gold and wood since the last call: a rise is earned (by source), a fall spent. Called after
 *  every command and every system that pays or earns, so each segment moves one way. */
export function runSettle(): void {
  const dg = wallet(HUMAN).gold - lastGold;
  const dw = wallet(HUMAN).wood - lastWood;
  lastGold = wallet(HUMAN).gold;
  lastWood = wallet(HUMAN).wood;
  if (dg > 0) {
    RUN[RS.goldIn] += dg;
    spread(dg, pendG, RS.goldBy);
  } else {
    RUN[RS.goldOut] -= dg;
    pendG.fill(0);
  }
  if (dw > 0) {
    RUN[RS.woodIn] += dw;
    spread(dw, pendW, RS.woodBy);
  } else {
    RUN[RS.woodOut] -= dw;
    pendW.fill(0);
  }
}

/** Start of a sim step. */
export function runStepStart(): void {
  setSrc(SRC.other);
}

/** New game (after G is reset) or a loaded one (`saved`: its counters). */
export function runReset(saved?: Float64Array): void {
  if (saved) RUN.set(saved);
  else RUN.fill(0);
  lastGold = wallet(HUMAN).gold;
  lastWood = wallet(HUMAN).wood;
  pendG.fill(0);
  pendW.fill(0);
  src = SRC.other;
}

/** Score 0..100: a win, the waves reached, a clean base, minus leaks and fallen soldiers. */
export function runScore(won: boolean): number {
  const waves = G.rules.waves;
  let leaks = 0;
  const last = G.rules.endless ? MAX_WAVES : waves;
  for (let w = 0; w <= last; w++) leaks += RUN[leakSlot(w)];
  const s =
    (won ? SCORE.win : 0) +
    (SCORE.progress * Math.min(G.wave, waves)) / waves +
    SCORE.base -
    SCORE.leak * leaks -
    SCORE.fallen * G.deaths;
  return Math.max(0, Math.min(100, Math.round(s)));
}

/** Letter grade of a score (data/game.ts GRADES, highest first). */
export const gradeOf = (score: number): string =>
  (GRADES.find((g) => score >= g.min) ?? GRADES[GRADES.length - 1]).grade;

/** Completed simulation seconds, including the boundary just before the last minute. */
function row(second: number): number {
  return LEDGER_START + (second % (LEDGER_SECONDS + 1)) * columns.length;
}

export function runSample(used: number): void {
  if (used > RUN[RS.peakPop]) RUN[RS.peakPop] = used;
  RUN[sampledAt] = Math.floor(G.step / RUN_PERIOD);
  const at = row(RUN[sampledAt]);
  for (let i = 0; i < columns.length; i++) RUN[at + i] = RUN[columns[i]];
}

export function ledgerSpan(): number {
  return Math.min(LEDGER_SECONDS, RUN[sampledAt]);
}

export function recentFlow(res: 'gold' | 'wood', kind: 'in' | 'out' | 'refund'): number {
  const second = RUN[sampledAt];
  const col = res === 'gold' ? 0 : 1;
  const i = kind === 'refund' ? 4 + col : col * 2 + Number(kind === 'out');
  return RUN[row(second) + i] - RUN[row(second - ledgerSpan()) + i];
}
