// Firebearer (纵火兵, firebearer.ts): its shot is a lobbed incendiary pot. Balance changes go here.

import { t } from '../i18n/t.ts';

const R = 1.8;
/** The pot bursts in a splash of `r` m (the unit's dmg as splash damage): zombies there burn (BURN.dur) and the free
 *  ground cells under it catch fire (fire-spread lightGround), so trees and buildings nearby may follow.
 *  `shot`: the lob (fireProj options; `rock`: round mesh and wind drift like a catapult stone). */
export const FIRE_POT = {
  r: R,
  shot: { spd: 12, scale: 1.6, arc: 3, noise: 1.2, rock: true, splash: R },
} as const;

export const THROWER = {
  name: t`纵火兵`,
  atkType: 'magic',
  armorType: 'light',
  gold: 60,
  wood: 30,
  pop: 1,
  hp: 110,
  range: 9,
  sight: 13,
  dmg: 6,
  rate: 2.4,
  spd: 3.5,
  bt: 8,
  tint: [1.15, 0.95, 0.85],
  sc: 1,
  flee: 0.3,
} as const;
