// Oil barrel (oil.ts): a burning barrel explodes after its fuse.
import type { AtkType } from './damage.ts';

/** `fuse` s after the barrel catches fire it explodes: zombies within `r` m take `dmg` of `atk` and burn (BURN.dur),
 *  soldiers there take friendly damage (FRIENDLY), free ground in range burns and flammable buildings catch fire. */
export const OIL = { fuse: 2, r: 3.5, dmg: 120, atk: 'magic' } as const satisfies {
  fuse: number;
  r: number;
  dmg: number;
  atk: AtkType;
};
