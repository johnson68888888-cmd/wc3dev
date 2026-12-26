// Commander and squad tuning. Side numbers follow DIRS4. The last squad is the mobile reserve.

import { t } from '../i18n/t.ts';
import type { DeputyStyle } from './ai.ts';

export const PHASE = { grow: 0, recall: 1, defend: 2, dawn: 3 } as const;
export const PHASE_NAMES = [t`白天发展`, t`入夜前回防`, t`防守`, t`黎明清场`] as const;
export const ARMY = {
  think: 0.5,
  command: 2,
  sortie: 4,
  full: 2,
  detour: 1.15,
  margin: 2,
  wound: 0.35,
  behind: 2,
  meet: 3,
  breach: 7,
  warning: 30,
  nestPower: 1600,
  garrison: 2,
  nestDefenseWave: 5,
  nightmareDefenseWave: 2,
  reinforceRatio: 1.5,
  anchor: 1,
  returnHealth: 0.82,
  lineDepth: 0.72,
  reserveRange: 24,
  pressureRange: 18,
  guardLimit: 1,
  line: 4,
  tech: ['fort', 'weapon', 'armor'],
  population: { balanced: 64, army: 80, turtle: 48 },
  /** seconds our fire may need for the next wave's health before arming outranks growth (ai/forecast.ts) */
  forecast: 100,
  /** soldiers on hand below floor + floorPerWave × wave: recruiting may also spend the city's share */
  floor: 6,
  floorPerWave: 2,
  /** a mixed army: beyond the first `shooters` rangers, snipers and priests, one of each kind for every `per` of them,
   *  the kind listed first before the others (priests mend, pots burn the crowd, shields hold it) */
  company: {
    shooters: 4,
    per: [
      ['priest', 8],
      ['firebearer', 4],
      ['guardsman', 5],
    ],
  },
  barracks: 2,
  /** wood per income tick below which, or a gold surplus over an empty woodpile, sawmills are added up to `saws` */
  wood: 16,
  saws: 4,
  houses: 10,
  towers: 16,
  artillery: 6,
  surplus: { gold: 600, wood: 240 },
  /** AI-run ranged soldiers focus fire: the zombie with the least health per its damage per second (the most harm
   *  killed soonest), plus `focusNear` per metre of distance as the tie-break (units/z-nearest.ts) */
  focusNear: 0.05,
  /** a city share past `gold` has run out of things to buy: the caps grow (houses, towers, sawmills and the
   *  population target; walls also grow past the style's) and recruiting may draw on the city's share */
  rich: { gold: 3000, houses: 6, towers: 8, saws: 2, pop: 24, walls: 16 },
  /** the army marches out in force by day (squads keep `garrison` each at home) when its power reaches `power` and
   *  the city is rich or the soldiers fill `share` of the style's population: nests it scouted first, else camps it
   *  outguns `edge` times */
  push: { power: 2400, share: 0.8, edge: 2 },
  /** in endless play, past Hell's own waves, the city sends a field army of `power` for the hive once `fit` of its
   *  whole power is fit to march and no side is under pressure; it stays out until the hive falls, less than `keep`
   *  of `power` is left or the siege stalls */
  storm: { power: 9000, fit: 0.5, keep: 0.4 },
  /** Seconds per health check and regroup. Withdraw early when visible enemies outnumber us by odds. */
  siege: { window: 60, progress: 0.05, regroup: 35, hero: 0.5, radius: 18, odds: 1.5 },
  /** wood piled up while gold is short (the city share holds `wood` or more and `ratio` times its gold): houses cost
   *  only wood and pay gold, so their cap grows by `houses` */
  glut: { wood: 400, ratio: 2, houses: 10 },
  average: 0.5,
  peak: 1,
  searchLeft: 6,
  sweepLeft: 64,
  sweepDelay: 2,
  stalledDelay: 12,
  sweepDepth: [0.86, 0.57, 0.32],
  sweepSeconds: 96,
  lane: 10,
  searchDetour: 1.65,
} as const;

// Rows by situation. Keep the daytime recruitment share during attacks so replacements can still train.
type Split = readonly [number, number];
export const QUOTAS = {
  balanced: [
    [0.22, 0.12],
    [0.16, 0.08],
    [0.22, 0.1],
    [0.18, 0.1],
  ],
  army: [
    [0.35, 0.12],
    [0.26, 0.1],
    [0.35, 0.1],
    [0.3, 0.1],
  ],
  turtle: [
    [0.15, 0.1],
    [0.12, 0.08],
    [0.15, 0.08],
    [0.14, 0.1],
  ],
} as const satisfies Record<DeputyStyle, readonly [Split, Split, Split, Split]>;
