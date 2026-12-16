// Additional head, ribcage and spine motion, in radians on the original rig. Timing is relative to contact.
import type { GlbHeroKey } from '../hero-glb.ts';

export type ActorKey = GlbHeroKey | 'king';
interface Performance {
  // Resting gaze, breathing, scan, head tilt and torso turn. Cycles per idle clip.
  pitch: number;
  breath: number;
  scan: number;
  tilt: number;
  turn: number;
  cycles: number;
  // Anticipation, contact and follow-through.
  coil: number;
  drive: number;
  roll: number;
  hold: number;
}
export const MOCAP: Record<ActorKey, Performance> = {
  // The watchman follows movement beyond the wall and holds still through release.
  hero: {
    pitch: -0.055,
    breath: 0.028,
    scan: 0.29,
    tilt: 0.036,
    turn: 0.086,
    cycles: 2,
    coil: -0.082,
    drive: 0.045,
    roll: -0.024,
    hold: 0.17,
  },
  // The iron guard shifts behind his shield and sinks into the hammer stroke.
  iron: {
    pitch: -0.11,
    breath: 0.049,
    scan: 0.105,
    tilt: -0.038,
    turn: 0.058,
    cycles: 1,
    coil: -0.18,
    drive: 0.145,
    roll: 0.083,
    hold: 0.09,
  },
  // The duelist looks across his lead shoulder and unwinds at the waist.
  blademaster: {
    pitch: -0.07,
    breath: 0.021,
    scan: 0.18,
    tilt: 0.066,
    turn: 0.115,
    cycles: 1,
    coil: -0.245,
    drive: 0.068,
    roll: -0.096,
    hold: 0.05,
  },
  // A level, distant gaze above a restrained rise and a long, deliberate finish.
  lichking: {
    pitch: -0.145,
    breath: 0.017,
    scan: 0.114,
    tilt: 0.018,
    turn: 0.033,
    cycles: 1,
    coil: -0.133,
    drive: 0.093,
    roll: 0.048,
    hold: 0.15,
  },
  // The ghoul tracks in short bursts, then leads the pounce with its head.
  ghoul: {
    pitch: -0.205,
    breath: 0.071,
    scan: 0.235,
    tilt: 0.14,
    turn: 0.106,
    cycles: 4,
    coil: 0.145,
    drive: 0.16,
    roll: -0.126,
    hold: 0.04,
  },
  // The king surveys the field before pitching the shoulders over the planted feet.
  king: {
    pitch: -0.096,
    breath: 0.047,
    scan: 0.185,
    tilt: -0.05,
    turn: 0.095,
    cycles: 1,
    coil: -0.164,
    drive: 0.133,
    roll: 0.091,
    hold: 0.115,
  },
};
