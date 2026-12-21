// Rams (ZRANK.ram): heavy walkers carrying a log that wreck wooden buildings. Balance changes go here.

/** From wave `from`, `share` of the wave's walkers are rams (picked by a hash of the zombie id, no RNG draw; a shade
 *  or bloater roll wins). A ram has `hp` × the walker's hp, is drawn × `sc`, walks at `spd` × speed, and its blow on a
 *  wooden building (data/material.ts) deals `woodMul` × its building damage; on stone it hits like a walker. */
import { t } from '../i18n/t.ts';

export const RAM = { name: t`撞城巨尸`, from: 5, share: 0.05, hp: 1.8, sc: 1.08, spd: 0.75, woodMul: 3 } as const;
