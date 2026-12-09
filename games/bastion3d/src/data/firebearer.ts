// Firebearer (纵火兵, firebearer.ts): its shot is a lobbed incendiary pot. Balance changes go here.

const R = 1.8;
/** The pot bursts in a splash of `r` m (the unit's dmg as splash damage): zombies there burn (BURN.dur) and the free
 *  ground cells under it catch fire (fire-spread lightGround), so trees and buildings nearby may follow.
 *  `shot`: the lob (fireProj options; `rock`: round mesh and wind drift like a catapult stone). */
export const FIRE_POT = {
  r: R,
  shot: { spd: 14, scale: 1.6, arc: 3, noise: 1.2, rock: true, splash: R },
} as const;
