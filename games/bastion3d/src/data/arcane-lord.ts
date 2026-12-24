// The master's moves in numbers: the witch's cards, the goddess's pages, the empress's black sun. Metres and seconds;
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
export const STROKE = { far: 16, ink: 4.2, lasts: 0.3 } as const;
/** Who she was, beside her always: where they float. */
export const TRINE = { back: 2.4, side: 4.8, up: 1.4 } as const;
/** Her disc: how far it flies, half its width going out and coming home, the seconds after which it turns, strikes
 *  again and is home. */
export const SUNDISC = { far: 20, half: 2.6, reap: 4.2, turn: 0.32, again: 0.46, home: 0.72 } as const;
/** Her well: how far it draws, how many cards hold its rim, how far its fall reaches. */
export const DARKWELL = { r: 13, cards: 6, blast: 9 } as const;
/** She crosses the field unseen: how far from its middle the cuts reach, how far beyond it she stands afterwards, how
 *  many cuts hang there and how close upon each other, and the seconds from the first until her fingers snap. */
const [GONE = 0, BACK = 0, SNAP = 0] = clipOf('S07', 'Flash').hits ?? [];
export const MOMENT = {
  r: 12,
  past: 13.5,
  cuts: 13,
  cards: 10,
  every: 0.046,
  gone: GONE,
  back: BACK,
  snap: SNAP - GONE,
} as const;
/** The black sun: metres of the ground it takes, how far to each side of its middle the two safe lanes run, and half
 *  their width; and what of the clip is what. */
export const BLACK_SUN = {
  r: 16,
  lane: 8,
  half: 1.7,
  dmg: 9,
  /** What the light of the other two adds to it. */
  fed: 1.35,
  lift: 0.8,
  /** Everything stops, and goes on. */
  snap: 1.98,
  drops: 2.24,
  /** How far before her palm its middle is as she bears it down. */
  palm: 6,
  land: beatOf('S07', 'Ultimate'),
} as const;
export const inLane = (across: number): boolean => Math.abs(Math.abs(across) - BLACK_SUN.lane) < BLACK_SUN.half;
/** The cards the black sun leaves standing, clear of the lanes: where each is round its middle (degrees), the picture
 * on
 *  it, the seconds after the fall at which it lets go, and how many blows it is worth. Two face to face go together;
 *  the last is a blade alone. */
export const WRECK = (
  [
    [72, ART.sword, 1, 1.6],
    [252, ART.sword, 1, 1.6],
    [108, ART.flame, 1.17, 1.6],
    [288, ART.flame, 1.17, 1.6],
    [90, ART.bolt, 1.34, 1.6],
    [270, ART.bolt, 1.34, 1.6],
    [13, ART.flame, 1.5, 1.6],
    [193, ART.flame, 1.5, 1.6],
    [167, ART.sword, 1.82, 3.2],
  ] as const
).map(([degrees, art, at, dmg]) => {
  const turn = (degrees * Math.PI) / 180;
  const far = BLACK_SUN.r * (Math.abs(Math.sin(turn)) > 0.5 ? 0.81 : 0.69);
  return { f: Math.cos(turn) * far, r: Math.sin(turn) * far, art, at, dmg };
});
/** How far round where one of them strikes. */
export const CARDSHOT = 3.2;
