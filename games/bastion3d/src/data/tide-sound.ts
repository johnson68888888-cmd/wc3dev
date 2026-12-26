// What the sunken court sounds like: which clip starts at which second of a move, and how it is played.
import type { Cue } from '@wc3dev/sfx';
import { blowCue, chargeCue, clipDue, type SoundRows } from './cast-sound.ts';
import type { CourtId } from './court-wild.ts';
import { beat, TIDE, WHALE } from './tide.ts';

/** An ordinary blow: several fighters strike at once, so it stays behind the great casts. */
const light = (vol: number, gap = 90): Cue => ({ gap, tier: 1, vol, jitter: 0.06 });
const charge = chargeCue('court');
const blow = blowCue('court');
export const COURT_CUES = {
  lance: light(0.6),
  draw: charge,
  swirl: { ...blow, duck: [0.7, 0.5] },
  shut: blow,
  swell: charge,
  walls: blow,
  veil: { gap: 200, tier: 2, vol: 0.7, jitter: 0 },
  ebb: charge,
  rise: { ...blow, duck: [0.55, 1.8] },
  gulp: blow,
  // the tail falls into the end of the wave instead of cutting it
  tail: { gap: 200, tier: 2, vol: 1, jitter: 0.03, duck: [0.45, 1.6] },
  hammer: light(0.7),
  haul: chargeCue('guard'),
  slam: blowCue('guard'),
  pearl: light(0.4),
  mend: light(0.55, 200),
  throw: light(0.45),
  pierce: { gap: 150, tier: 2, vol: 0.85, jitter: 0.04 },
  claw: light(0.45),
  shear: { gap: 150, tier: 2, vol: 0.85, jitter: 0.04 },
  arc: light(0.45),
  lay: { gap: 200, tier: 1, vol: 0.55, jitter: 0.04 },
  mine: { gap: 60, tier: 2, vol: 0.6, jitter: 0.08 },
  jet: light(0.71),
  spill: { gap: 180, tier: 2, vol: 0.92, jitter: 0.025, duck: [0.64, 0.8] },
  dent: light(0.45, 158),
  drag: light(0.52, 125),
} satisfies Record<string, Cue>;
export type CourtSound = keyof typeof COURT_CUES;
export const COURT_SOUNDS = Object.keys(COURT_CUES) as CourtSound[];

const LOCK = beat('QE', 'Ultimate');
/** Projectiles and the released veil land where the water actually strikes, after a variable delay. */
export function courtContact(by: CourtId, kind: string, size: number): CourtSound | undefined {
  if (kind === 'burst' && by === 'QE') return 'jet';
  if (kind === 'block' && by === 'QE') return 'dent';
  if (kind === 'ring' && by === 'QE' && size === TIDE.eddy.r) return 'drag';
  if (kind === 'ring' && by === 'QE' && size === TIDE.veil.r) return 'spill';
  return kind === 'boom' && (by === 'JA' || size === 2) ? 'mine' : undefined;
}

/** By fighter and clip of the move. */
export const COURT_SOUND: Readonly<Record<CourtId, Readonly<Record<string, SoundRows<CourtSound>>>>> = {
  QE: {
    Attack: [[beat('QE', 'Attack'), 'lance']],
    Eddy: [
      [beat('QE', 'Eddy') - 0.97, 'draw'],
      [beat('QE', 'Eddy'), 'swirl'],
      [beat('QE', 'Eddy', 3), 'shut'],
    ],
    Walls: [
      [beat('QE', 'Walls') - 1.37, 'swell'],
      [beat('QE', 'Walls'), 'walls'],
    ],
    Veil: [[beat('QE', 'Veil') - 0.3, 'veil']],
    Ultimate: [
      [LOCK - 1.97, 'ebb'],
      [LOCK, 'rise'],
      [LOCK + WHALE.bite, 'gulp'],
      [LOCK + WHALE.slap, 'tail'],
    ],
  },
  T1: {
    Attack: [[beat('T1', 'Attack'), 'hammer']],
    Slam: [
      [beat('T1', 'Slam') - 1.39, 'haul'],
      [beat('T1', 'Slam'), 'slam'],
    ],
  },
  PB: { Attack: [[beat('PB', 'Attack'), 'pearl']], Heal: [[beat('PB', 'Heal'), 'mend']] },
  HB: { Attack: [[beat('HB', 'Attack'), 'throw']], Pierce: [[beat('HB', 'Pierce'), 'pierce']] },
  C2: {
    Attack: [[beat('C2', 'Attack'), 'claw']],
    AttackL: [[beat('C2', 'Attack'), 'claw']],
    Shear: [[beat('C2', 'Shear'), 'shear']],
  },
  JA: { Attack: [[beat('JA', 'Attack'), 'arc']], Mines: [[beat('JA', 'Mines'), 'lay']] },
};

/** The clip that starts between two seconds of `clip` played by `id`. */
export const courtSoundDue = (id: CourtId, clip: string, from: number, to: number): CourtSound | undefined =>
  clipDue(COURT_SOUND[id][clip] ?? [], from, to);
