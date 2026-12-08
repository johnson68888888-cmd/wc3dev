// Threat -> soundtrack mood: a pure score from the zombies near the base, the wave and the hero's health, with
// enter / exit hysteresis and a minimum hold so the music does not flap. No three / DOM; the view feeds it.
import type { MusicMood } from '@wc3dev/sfx';
import { MOOD } from './data/music.ts';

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
