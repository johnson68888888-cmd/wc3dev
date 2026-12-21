// Bloaters (ZRANK.bloat): walkers that burst on death and infect the soldiers around them. Balance changes go here.

import { t } from '../i18n/t.ts';
import type { AtkType } from './damage.ts';

/** From wave `from`, `share` of the wave's walkers are bloaters (picked by a hash of the zombie id, no RNG draw; a
 *  shade roll wins). On death one bursts: every soldier within `r` m takes `dmg` of `atk` damage (one it kills rises
 *  as a walker, like any fallen soldier); a burning bloater also lights the standing trees within `r`. */
export const BLOAT = { name: t`剧毒爆囊尸`, from: 4, share: 0.06, r: 2.5, dmg: 40, atk: 'magic' } as const satisfies {
  name: string;
  from: number;
  share: number;
  r: number;
  dmg: number;
  atk: AtkType;
};
