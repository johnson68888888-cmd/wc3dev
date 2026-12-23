// Pose families for soldier crowds, including units drawn separately.

import { SOL_STYLE } from '../data/pose.ts';
import type { UnitKey } from '../data/units.ts';
export const STYLE_BY_KEY: Record<UnitKey, number> = {
  mortar: SOL_STYLE.rifle,
  priest: SOL_STYLE.priest,
  ranger: SOL_STYLE.crossbow,
  sniper: SOL_STYLE.rifle,
  hero: SOL_STYLE.hero,
  iron: SOL_STYLE.hero,
  blademaster: SOL_STYLE.hero,
  lichking: SOL_STYLE.hero,
  ghoul: SOL_STYLE.guardsman,
  'crown-stag': SOL_STYLE.hero,
  'tomb-oak': SOL_STYLE.hero,
  caldera: SOL_STYLE.hero,
  'abyss-empress': SOL_STYLE.hero,
  'drowned-guard': SOL_STYLE.hero,
  'tide-priest': SOL_STYLE.priest,
  'ray-hunter': SOL_STYLE.rifle,
  'scarlet-veil': SOL_STYLE.priest,
  'reef-pincer': SOL_STYLE.guardsman,
  'woodland-pikeman': SOL_STYLE.guardsman,
  'net-hunter': SOL_STYLE.rifle,
  'ivory-priestess': SOL_STYLE.priest,
  'hammer-guard': SOL_STYLE.guardsman,
  'dwarf-gunner': SOL_STYLE.rifle,
  'dwarf-mortar': SOL_STYLE.rifle,
  colossus: SOL_STYLE.hero,
  guardsman: SOL_STYLE.guardsman,
  firebearer: SOL_STYLE.firebearer,
};
