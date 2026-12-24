// What the arcane court's packer makes of every delivered piece: triangles in the game, of its distant twin, and for
// what stands still its size in metres and the part of the art it is.

/** Everybody on a skeleton (bake.mjs): triangles near and far. The bosses keep 2K textures. */
export const FIGURES = {
  F1: [100000, 9000],
  S03A: [100000, 9000],
  S07: [100000, 9000],
  E01S: [52000, 6000],
  E02R: [52000, 6000],
  E03R: [48000, 6000],
  E04R: [52000, 6000],
  E05R: [52000, 6000],
  U01: [22000, 3200],
  U02: [24000, 3400],
  U03: [24000, 3400],
  U04: [22000, 3200],
  U05: [20000, 3000],
  U06: [22000, 3200],
};
/** Weapons in a hand, as the bake left them. */
export const HELD = { W01: 12000, W03: 9000, W04: 9000, W06: 4000, W07: 4000, W08: 4500, W09: 5000 };

/** The turret of the crystal cannon: all above its ring. */
const inTurret = (_x, y) => y > 0.004;
/** The crystal in the lotus of the spring. */
const inBud = (x, y, z) => y > 0.12 && Math.hypot(x + 0.052, z) < 0.0735 && !(y < 0.17 && x + 0.052 < -0.068);
/** The witch's hat, down to its brim, which sits aslant on her. */
const BRIM = { ahead: 0.31, right: -0.4 };
const inHat = (x, y, z) => y > 0.358 + BRIM.ahead * (x - 0.04) + BRIM.right * (z - 0.017);
/** How far the delivered gun points to its left (degrees). */
const GUN = 23.3;
/** `size`: metres to a unit of the art, `turn`: how far its front is from +z (degrees), `far`: its shadow's triangles,
 *  `zero`: the art's height that stands at 0 (its foot if not given), `level`: the slope to be
 *  taken out of it, `only`, `less`: which part of the art it is. */
export const STILLS = {
  B01: { size: 24, turn: 90, triangles: 62000, far: 9000 },
  B02: { size: 25, turn: 90, triangles: 66000, far: 9000 },
  B03: { size: 22, turn: 90, triangles: 56000, far: 8000 },
  B04: { size: 24, turn: 90, triangles: 56000, far: 8000 },
  B05: { size: 18, turn: 90, triangles: 56000, far: 8000 },
  B06: { size: 14, turn: 90, triangles: 40000, far: 7000 },
  HAT: {
    from: 'F1',
    size: 11,
    turn: 90,
    triangles: 9000,
    far: 1500,
    only: inHat,
    zero: 0.36,
    ahead: 0.04,
    level: BRIM,
  },
  T01: { size: 11, turn: 90, triangles: 28000, far: 5000, less: inBud },
  C01: { from: 'T01', size: 11, turn: 90, triangles: 700, far: 200, only: inBud, zero: 0.12, ahead: -0.052 },
  T02: { size: 13, turn: 90, triangles: 32000, far: 5000 },
  T03: { size: 14, turn: 90, triangles: 28000, far: 5000 },
  T04: { size: 14.5, turn: 90, triangles: 28000, far: 5000 },
  T05: { size: 11, turn: 90, triangles: 16000, far: 3000, less: inTurret, zero: -0.352 },
  C05: {
    from: 'T05',
    size: 11,
    turn: 90 + GUN,
    triangles: 16000,
    far: 3000,
    only: inTurret,
    zero: 0.004,
    ahead: -0.045,
  },
  T06: { size: 11, turn: 90, triangles: 30000, far: 5000 },
  T07: { size: 16, turn: 90, triangles: 34000, far: 5000 },
  W02: { size: 1.7, turn: 90, triangles: 9000, far: 1500, zero: 0 },
  W05: { size: 2.1, turn: 90, triangles: 8000, far: 1500, zero: 0 },
  W10: { size: 0.62, turn: 90, triangles: 3500, far: 900, zero: 0 },
  W11: { size: 3.2, turn: 90, triangles: 9000, far: 1500, zero: 0 },
};
