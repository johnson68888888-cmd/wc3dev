// Soundtrack threat numbers (music-mood.ts): when the music turns tense. Balance changes go here.

export const MOOD = {
  /** zombies within `radius` m of one of our (non-wall) buildings count as near the base */
  radius: 22,
  /** threat score = near * perZombie + (wave in progress ? wave : 0) + (hero hp below heroLow ? hero : 0) */
  perZombie: 0.12,
  wave: 0.25,
  hero: 0.25,
  heroLow: 0.35,
  /** tense from this score up, back to calm / dark below `exit`, each side held at least this many sim seconds */
  enter: 1,
  exit: 0.5,
  holdTense: 20,
  holdCalm: 6,
  /** the threat is sampled this many times per sim second */
  rate: 4,
} as const;
