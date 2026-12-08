// Music styles (data): tempo, chord progression, and the pattern of each layer, all in MIDI note numbers.

/** Pad timbres: warm (day), dark (night), strings, tremolo strings (battle). */
export type PadVoice = 'warm' | 'dark' | 'strings' | 'tremolo';
/** Lead timbres: breathy flute, low cello, brass. */
export type LeadVoice = 'flute' | 'cello' | 'brass';
/** Drum hits: X boom + crash, B big taiko, k kick, h heartbeat, s snare, t tom, x hat, '.' rest. */
export type DrumHit = 'X' | 'B' | 'k' | 'h' | 's' | 't' | 'x';

export interface MusicStyle {
  bpm: number;
  barsPerChord: number;
  /** each chord: bass root, then the pad voicing */
  chords: readonly (readonly number[])[];
  pad: { voice: PadVoice; gain: number };
  /** per eighth note: semitones above the root, -1 rest; `drive` is a gritty filtered saw, else a soft sine */
  bass: { steps: readonly number[]; gain: number; drive: boolean };
  /** eighth-note arpeggio over the pad voicing, `odds` per eighth */
  arp?: { odds: number; gain: number; octave: number };
  /** a phrase over the scale starts on a bar with these odds */
  lead?: { odds: number; scale: readonly number[]; voice: LeadVoice; gain: number };
  /** a bell on a beat with these odds */
  bell?: { odds: number; notes: readonly number[]; gain: number };
  /** sixteen steps per bar (`first` opens every 4 bars, `fill` closes them) */
  drums?: { steps: string; first?: string; fill: string; gain: number };
  /** staccato strings per sixteenth: semitones above the root + `octave`, -1 rest */
  ostinato?: { steps: readonly number[]; octave: number; gain: number };
  /** a fixed melody, one entry per bar (cycled): [beat, MIDI note, beats] */
  motif?: { bars: readonly (readonly (readonly [number, number, number])[])[]; voice: LeadVoice; gain: number };
  /** a rising noise sweep and a climbing saw over the last bar of every `every` bars */
  riser?: { every: number; gain: number };
  /** every `every` bars the music climbs a semitone, `steps` times, then starts over */
  climb?: { every: number; steps: number };
  /** distorted low brass blast on the root every `every` bars, `bars` long */
  braam?: { every: number; bars: number; gain: number };
  /** intensity tiers of `bars` bars: the motif joins in tier 1 and jumps an octave in tier 2; hats per tier */
  tiers?: { bars: number; hats: readonly string[]; hatGain: number };
  /** short brass chord on every chord change */
  stab?: { gain: number };
  /** reverb send of the whole style */
  wet: number;
  /** loudness of the whole style */
  level: number;
}

/** Day: D dorian, slow and open. */
const CALM: MusicStyle = {
  bpm: 68,
  barsPerChord: 2,
  chords: [
    [38, 57, 60, 64, 65],
    [34, 58, 62, 65, 69],
    [41, 57, 60, 64, 67],
    [36, 55, 60, 62, 67],
  ],
  pad: { voice: 'warm', gain: 0.05 },
  bass: { steps: [0, -1, -1, -1, 7, -1, -1, -1], gain: 0.16, drive: false },
  arp: { odds: 0.45, gain: 0.07, octave: 12 },
  lead: { odds: 0.5, scale: [62, 64, 65, 67, 69, 72, 74, 76, 77], voice: 'flute', gain: 0.07 },
  wet: 0.45,
  level: 0.9,
};

/** Night: D phrygian, a slow heartbeat, bells in the dark, an A7 that never settles. */
const DARK: MusicStyle = {
  bpm: 58,
  barsPerChord: 2,
  chords: [
    [38, 53, 57, 62],
    [39, 55, 58, 63],
    [38, 53, 57, 62],
    [33, 52, 55, 61],
  ],
  pad: { voice: 'dark', gain: 0.06 },
  bass: { steps: [0, -1, -1, -1, -1, -1, -1, -1], gain: 0.2, drive: false },
  arp: { odds: 0.18, gain: 0.05, octave: 0 },
  lead: { odds: 0.35, scale: [50, 51, 53, 55, 57, 58, 60, 62], voice: 'cello', gain: 0.08 },
  bell: { odds: 0.14, notes: [74, 75, 77, 81, 82], gain: 0.035 },
  drums: { steps: 'h..h............', fill: 'h..h........h.h.', gain: 0.5 },
  wet: 0.6,
  level: 1,
};

/** Threat near the base: D minor at 96 bpm, strings, a kick-and-heartbeat pulse, a low chromatic ostinato and a slow
 *  riser; between the night's dark and the boss's battle. */
const TENSE: MusicStyle = {
  bpm: 96,
  barsPerChord: 2,
  chords: [
    [38, 57, 62, 65],
    [34, 58, 62, 65],
    [31, 55, 58, 62],
    [33, 55, 61, 64],
  ],
  pad: { voice: 'strings', gain: 0.045 },
  bass: { steps: [0, -1, 0, -1, 0, -1, 7, -1], gain: 0.15, drive: false },
  lead: { odds: 0.3, scale: [50, 53, 55, 57, 58, 60, 62], voice: 'cello', gain: 0.07 },
  drums: { steps: 'k..h..k.k..h..x.', fill: 'k..k..k.ttttss..', gain: 0.6 },
  ostinato: { steps: [0, -1, 0, -1, 1, -1, 0, -1, 0, -1, 0, -1, 1, -1, 0, -1], octave: 12, gain: 0.03 },
  riser: { every: 8, gain: 0.06 },
  wet: 0.4,
  level: 1.2,
};

/** Boss: D minor at 140 bpm. Tension comes from the writing: a chromatic low-string ostinato (D–E♭), tremolo strings,
 *  a brass horn call that grinds on the minor sixth and the leading tone, ♭II and A7 chords, a riser into a boom and
 *  crash every 8 bars, and a semitone climb each time round. Louder than the other styles. */
const BATTLE: MusicStyle = {
  bpm: 140,
  barsPerChord: 1,
  chords: [
    [38, 57, 62, 65],
    [38, 57, 62, 65],
    [34, 58, 62, 65],
    [33, 57, 61, 64],
    [38, 57, 62, 65],
    [39, 58, 63, 67],
    [34, 58, 62, 65],
    [33, 55, 61, 64],
  ],
  pad: { voice: 'tremolo', gain: 0.03 },
  bass: { steps: [0, 0, 12, 0, 0, 12, 0, 12], gain: 0.14, drive: true },
  drums: { steps: 'B..kB.k.B..kB.ks', first: 'X..kB.k.B..kB.ks', fill: 'B.k.B.k.ttttssss', gain: 0.75 },
  ostinato: { steps: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 1], octave: 12, gain: 0.05 },
  motif: {
    voice: 'brass',
    gain: 0.075,
    bars: [
      [
        [0, 62, 1.5],
        [1.5, 69, 0.5],
        [2, 70, 1],
        [3, 69, 1],
      ],
      [
        [0, 65, 0.75],
        [0.75, 64, 0.25],
        [1, 62, 3],
      ],
      [
        [0, 70, 1.5],
        [1.5, 69, 0.5],
        [2, 67, 1],
        [3, 65, 1],
      ],
      [
        [0, 64, 2],
        [2, 61, 2],
      ],
      [
        [0, 74, 1.5],
        [1.5, 69, 0.5],
        [2, 70, 1],
        [3, 69, 1],
      ],
      [
        [0, 70, 1.5],
        [1.5, 67, 0.5],
        [2, 63, 2],
      ],
      [
        [0, 65, 1],
        [1, 67, 1],
        [2, 69, 1],
        [3, 70, 1],
      ],
      [[0, 73, 4]],
    ],
  },
  stab: { gain: 0.08 },
  riser: { every: 8, gain: 0.09 },
  braam: { every: 4, bars: 2, gain: 0.09 },
  tiers: { bars: 8, hats: ['x...x...x...x...', 'x.x.x.x.x.x.x.x.', 'xxxxxxxxxxxxxxxx'], hatGain: 0.5 },
  climb: { every: 8, steps: 3 },
  wet: 0.3,
  level: 1.5,
};

/** Music moods a game picks from; `none` fades out. */
export const MUSIC_STYLES = { calm: CALM, dark: DARK, tense: TENSE, battle: BATTLE } as const;
export type MusicMood = keyof typeof MUSIC_STYLES | 'none';
