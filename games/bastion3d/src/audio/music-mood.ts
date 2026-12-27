// Threat -> soundtrack mood: a pure score from the zombies near the base, the wave and the hero's health, with
// enter / exit hysteresis and a minimum hold so the music does not flap. No three / DOM; the view feeds it.

import { eachDiscCell } from '@wc3dev/rts/sim';
import type { MusicMood } from '@wc3dev/sfx';
import { MOOD } from '../data/music.ts';

/** What the mood depends on (gathered by music-view.ts). */
export interface MoodInput {
  over: boolean;
  boss: boolean;
  night: boolean;
  /** zombies within MOOD.radius of our buildings */
  near: number;
  /** a wave has zombies out (queued to spawn or alive) */
  waveOn: boolean;
  /** hero health 0..1 (1 with no hero) */
  heroHp: number;
}

/** Hysteresis memory: whether the music is tense and since when (sim time). */
export interface MoodState {
  tense: boolean;
  since: number;
}

export const freshMoodState = (): MoodState => ({ tense: false, since: 0 });

export function threatScore(i: MoodInput): number {
  return i.near * MOOD.perZombie + (i.waveOn ? MOOD.wave : 0) + (i.heroHp < MOOD.heroLow ? MOOD.hero : 0);
}

/** The mood at sim time `now`; updates `st` (a threat flips tense on at MOOD.enter and off below MOOD.exit, after
 *  its hold time). Game over and the boss override; night is dark, day calm, when not tense. */
export function moodStep(st: MoodState, i: MoodInput, now: number): MusicMood {
  if (i.over) return 'none';
  if (i.boss) return 'battle';
  if (now < st.since) st.since = now;
  const s = threatScore(i);
  if (!st.tense && s >= MOOD.enter && now - st.since >= MOOD.holdCalm) {
    st.tense = true;
    st.since = now;
  } else if (st.tense && s < MOOD.exit && now - st.since >= MOOD.holdTense) {
    st.tense = false;
    st.since = now;
  }
  if (st.tense) return 'tense';
  return i.night ? 'dark' : 'calm';
}

/** Side of one coarse threat-grid cell, m (divides every MAP_SIZES edge). */
export const NEAR_CELL = 4;

/** Result of one `nearBase` pass. */
export interface NearResult {
  near: number;
  waveOn: boolean;
}

let stamped: Uint8Array = new Uint8Array(0);
const stamp = (c: number): void => {
  stamped[c] = 1;
};

/** Zombies near the base in one pass: stamps each building's disc (radius `r` m) onto the coarse `grid`
 *  (`cols` × `cols` cells of NEAR_CELL m over a map centred on 0 with half-edge `half`), then counts the
 *  `active` zombies standing in a stamped cell. A wave zombie (`wave` > 0) that is not `dying` sets `waveOn`.
 *  Cell-granular: a zombie counts iff its cell's offset from a building's cell is within r, so the count differs
 *  from the exact distance test by at most one cell diagonal (√2 · NEAR_CELL) at the disc edge. */
export function nearBase(
  grid: Uint8Array,
  cols: number,
  half: number,
  r: number,
  bx: ArrayLike<number>,
  bz: ArrayLike<number>,
  nb: number,
  zx: ArrayLike<number>,
  zz: ArrayLike<number>,
  zstate: ArrayLike<number>,
  zwave: ArrayLike<number>,
  nz: number,
  active: number,
  dying: number,
  out: NearResult,
  onActive?: (i: number) => void,
): void {
  grid.fill(0);
  stamped = grid;
  for (let b = 0; b < nb; b++) {
    const ix = Math.floor((bx[b] + half) / NEAR_CELL);
    const iz = Math.floor((bz[b] + half) / NEAR_CELL);
    eachDiscCell(cols, ix, iz, r / NEAR_CELL, stamp);
  }
  let near = 0;
  let waveOn = false;
  for (let i = 0; i < nz; i++) {
    const s = zstate[i];
    if (zwave[i] > 0 && s !== dying) waveOn = true;
    if (s !== active) continue;
    onActive?.(i);
    const x = Math.floor((zx[i] + half) / NEAR_CELL);
    const z = Math.floor((zz[i] + half) / NEAR_CELL);
    if (x >= 0 && x < cols && z >= 0 && z < cols) near += grid[z * cols + x];
  }
  out.near = near;
  out.waveOn = waveOn;
}
