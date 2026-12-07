// Music styles (data): tempo, chord progression, and the pattern of each layer, all in MIDI note numbers.

/** Pad timbres: warm (day), dark (night), strings (battle). */
export type PadVoice = 'warm' | 'dark' | 'strings';
/** Lead timbres: breathy flute, low cello, brass. */
export type LeadVoice = 'flute' | 'cello' | 'brass';
/** Drum hits: B big taiko, k kick, h heartbeat, s snare, t tom, '.' rest. */
export type DrumHit = 'B' | 'k' | 'h' | 's' | 't';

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
  /** sixteen steps per bar (`fill` on every 4th bar) */
  drums?: { steps: string; fill: string; gain: number };
  /** short brass chord on every chord change */
  stab?: { gain: number };
  /** reverb send of the whole style */
  wet: number;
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
};

/** Boss: D harmonic minor, driving ostinato, taiko, brass. */
const BATTLE: MusicStyle = {
  bpm: 104,
  barsPerChord: 1,
  chords: [
    [38, 57, 62, 65],
    [34, 58, 62, 65],
    [43, 55, 58, 62],
    [45, 57, 61, 64],
  ],
  pad: { voice: 'strings', gain: 0.035 },
  bass: { steps: [0, 0, 12, 0, 0, 12, 7, 12], gain: 0.12, drive: true },
  lead: { odds: 0.55, scale: [62, 64, 65, 67, 69, 70, 73, 74, 76, 77], voice: 'brass', gain: 0.06 },
  drums: { steps: 'B.....B.B...s...', fill: 'B.....B.t.t.ttss', gain: 0.6 },
  stab: { gain: 0.05 },
  wet: 0.3,
};

/** Music moods a game picks from; `none` fades out. */
export const MUSIC_STYLES = { calm: CALM, dark: DARK, battle: BATTLE } as const;
export type MusicMood = keyof typeof MUSIC_STYLES | 'none';
