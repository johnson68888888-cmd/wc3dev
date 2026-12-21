// Hero artifacts: crafted at an altar instead of dropped, tied to the hero's skills. Balance changes go here.

import { t } from '../i18n/t.ts';
import { Q } from './quality.ts';

/** Distance from an altar's footprint edge within which the hero can craft an artifact or devour gear. */
export const ALTAR_REACH = 4;

/** 晨星之弓: crafted by a watcher of level `heroLv` within ALTAR_REACH m of an altar for `essence` legend essence and
 *  `gold`. Pierce becomes chain lightning: it strikes the first zombie on its line, then jumps `jumps` times to the
 *  nearest new zombie within r m, each hit dealing `dmg` × the pierce damage; dawn stuns `stun` s longer. */
export const MORNINGSTAR = {
  name: t`晨星之弓`,
  /** its codex entry (codex.ts) */
  codexId: 'art',
  base: 'bow',
  q: Q.purple,
  heroLv: 6,
  essence: 1,
  gold: 300,
  jumps: 6,
  r: 8,
  dmg: 1,
  stun: 1,
} as const;

/** 熔火壁垒: crafted by an iron guard of level `heroLv` within ALTAR_REACH m of an altar for `essence` legend essence
 *  and `gold`. Stomp widens by `stompR` m and ignites zombies it hits for `burn` s; unbowed lasts `unbowedDur` s
 *  longer and immediately mends finished buildings within its taunt radius by `mend` hp. */
export const FORGESHIELD = {
  name: t`熔火壁垒`,
  /** its codex entry (codex.ts) */
  codexId: 'art:iron',
  base: 'shield',
  q: Q.purple,
  heroLv: 6,
  essence: 1,
  gold: 300,
  stompR: 2.5,
  burn: 4,
  unbowedDur: 2,
  mend: 200,
} as const;

/** 炎魔战刃: crafted by a blademaster of level `heroLv` within ALTAR_REACH m of an altar for `essence` legend essence
 *  and `gold`. Bladestorm lasts `stormDur` s longer and widens by `stormR` m; breaking windwalk triggers a flame nova
 *  within `novaR` m that ignites zombies for `burn` s. */
export const FLAMEBLADE = {
  name: t`炎魔战刃`,
  /** its codex entry (codex.ts) */
  codexId: 'art:blademaster',
  base: 'amulet',
  q: Q.purple,
  heroLv: 6,
  essence: 1,
  gold: 300,
  stormDur: 2,
  stormR: 1.5,
  novaR: 5.5,
  burn: 4,
} as const;

/** 霜誓之冠: crafted by a frost knight of level `heroLv` within ALTAR_REACH m of an altar for `essence` legend essence and
 *  `gold`. Frost Nova widens by `novaR` m and freezes `freezeAdd` s longer; Summon Frost Wyrm lasts `wyrmDur` s longer,
 *  and Raise Dead summons `extraGhoul` extra Ghoul. */
export const FROSTCROWN = {
  name: t`霜誓之冠`,
  /** its codex entry (codex.ts) */
  codexId: 'art:lichking',
  base: 'helm',
  q: Q.purple,
  heroLv: 6,
  essence: 1,
  gold: 300,
  novaR: 2,
  freezeAdd: 0.75,
  wyrmDur: 6,
  extraGhoul: 1,
} as const;
