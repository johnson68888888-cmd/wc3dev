// The master's moves in numbers: the witch's cards, the goddess's pages, the empress's dead star. Metres and seconds;
// damage in her ordinary blows.
import { beatOf, clipOf } from './arcane.ts';

/** The pictures on the sheet of cards. */
export const ART = { sword: 0, flame: 1, bolt: 2, lock: 3, beast: 4, back: 5 } as const;
/** A dealt card: seconds from her hand until it has turned over, and what the three spells reach. */
export const DEAL = { flip: 0.34, short: 2, sword: 7, wave: 12, half: 2.4, leap: 7 } as const;
/** Cards laid face down: how long before they are armed and until they give up, how near one must come, and what the
 *  chains reach. */
export const TRAP = {
  arm: 0.45,
  lasts: 6,
  near: 2.2,
  grab: 7.5,
  chains: 6,
  blow: 0.78,
  r: 4.4,
  dmg: 2,
  press: 3.4,
} as const;
/**
 * The seal: how far before her it is, its size, the second it breaks open. The beast's own blows come with its clip.
 */
export const STARSEAL = { ahead: 3.4, r: 4.6, bursts: 0.95, nearest: 4.5, farthest: 13, land: 4.8, rip: 7 } as const;
export const POUNCE = clipOf('BEAST', 'Pounce');
export const REIGN = clipOf('BEAST', 'Reign');
/** Five cards made one: when it stands behind her, and when the beast steps out of it. */
export const FIVE = {
  card: beatOf('F1', 'Ultimate'),
  beast: beatOf('F1', 'Ultimate', 1) - (REIGN.hits?.[0] ?? 0),
  tall: 11,
  before: 6,
  roar: 16,
  sweep: 12,
  caught: 3.62,
} as const;
/** A page of the field: how wide it is from its hinge to its edge, how long, and what the spells on it do. */
export const PAGE = { wide: 13, long: 15, stands: 3.4, volleys: [0.3, 0.55, 0.8] } as const;
export const LEAF = {
  Winter: beatOf('S03A', 'Winter', 1) - beatOf('S03A', 'Winter'),
  Thunder: beatOf('S03A', 'Thunder', 1) - beatOf('S03A', 'Thunder'),
} as const;
/** Peaks on the page of thunder: ahead and right of its middle, and how tall. */
export const PEAKS = [
  [0.6, 0.4, 6.4],
  [3.8, -3.4, 4.6],
  [4.4, 3.2, 5],
  [-3.4, -4.2, 4],
  [-3.9, 3.9, 4.4],
  [-1.2, -1.6, 3.2],
  [1.6, 4.9, 3],
] as const;
/** The book that opens under them: half its width, its length, when it is open, when its castle stands and when it
 *  begins to shut and is shut. */
export const GRIMOIRE = {
  wide: 11,
  long: 17,
  opens: beatOf('S03A', 'Ultimate'),
  stands: beatOf('S03A', 'Ultimate', 1),
  shuts: 2.24,
  shut: beatOf('S03A', 'Ultimate', 2),
} as const;
/** Strokes that run over the ground: how far, half their width, seconds on the way. */
export const STROKE = { far: 16, ink: 4.2, night: 5, lasts: 0.3 } as const;
/** Who she was, beside her: how long they stay, how many of her moves they follow, and with what share. */
export const TRINE = { lasts: 14, moves: 3, share: 0.4, back: 2.4, side: 4.3, up: 1.3 } as const;
/** The dead star: metres of ground it takes, how far to each side of its middle the two sunbeams run and half their
 *  width, its own size, when it is caught, let fall, down, and broken. */
export const DEAD_STAR = {
  r: 12.5,
  lane: 6,
  half: 1.5,
  size: 4.2,
  high: 13.5,
  caught: 1.45,
  falls: 2.3,
  land: beatOf('S07', 'Ultimate'),
  breaks: beatOf('S07', 'Ultimate', 1),
} as const;
export const inLane = (across: number): boolean => Math.abs(Math.abs(across) - DEAD_STAR.lane) < DEAD_STAR.half;
