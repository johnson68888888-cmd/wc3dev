// Prices, operating limits and branches of the horde economy.

import { t } from '../i18n/t.ts';
import { price } from './horde-sites.ts';
import type { TechKey } from './research.ts';
export const INDUSTRY = {
  start: price(120, 25, 0),
  cap: [650, 300, 160],
  store: [300, 150, 80],
  yield: [9, 6, 2],
  rate: [60, 72, 100, 125, 160],
  soldiers: [3, 5, 8, 12, 16],
  interval: [120, 90, 65, 50, 35],
  fronts: [1, 2, 2, 3, 4],
  rounds: [1, 2, 6, 12, 12],
  cooldown: 150,
  retry: 0.5,
  /** Metres a boss throws those who stand in its way out. */
  shove: 2,
  rebirth: 0.5,
  maxTax: 2.5,
  reserve: 100,
  outlook: 60,
  worksLimit: [3, 2, 3],
  spare: 0.45,
  escortOrders: 2,
  intel: 180,
  rally: 25,
  working: 0.5,
  convene: [36, 32, 28, 24, 20],
  rendezvous: 16,
  escortRadius: 18,
  escortSlots: [1, 1, 2, 2, 3],
  courtRadius: [8, 9, 7],
  bankRadius: [5, 6, 7, 8, 9, 11, 13, 15],
  wallStages: 4,
  apron: 5,
  bastion: 4,
  outerReserve: 45,
  wing: [2, 3, 3, 4, 4],
  wallDistance: [10, 12, 9, 14, 8],
  rebuild: 35,
  wallBudget: 15,
  commit: 90,
  density: 12,
  guns: 1.45,
  hero: 6,
  wall: 1.5,
  mass: 1.25,
  pivot: 2,
  parade: 8,
  factoryRadius: 25,
  trainGap: [40, 32, 24, 20, 18],
  campaignReserve: [140, 150, 180, 200, 230],
  /** Metres past a nest's side within which its works are set; a boss temple goes round the walls. */
  siteReach: 13,
  templeReach: 26,
  wallRetry: 15,
  /** Metres the dead on a wall line step off it. */
  aside: 1.8,
  memory: 0.93,
  stock: [55, 65, 75, 85, 95],
  offering: 6,
  forward: 40,
  slots: 4,
  pathBudget: 4096,
  cargo: 18,
} as const;
const base = price(70, 25, 0);
const rite = price(100, 35, 20);
export const DISCIPLINES = {
  blood: { name: t`黑血`, lab: 'T01', need: 'R01', cost: base, time: 40 },
  armour: { name: t`骨甲`, lab: 'T02', need: 'R02', cost: base, time: 40 },
  crown: { name: t`王权`, lab: 'T03', need: 'B01', cost: rite, time: 55 },
  silk: { name: t`茧化`, lab: 'T03', need: 'B05', cost: rite, time: 55 },
  dragon: { name: t`龙祭`, lab: 'T03', need: 'B06', cost: rite, time: 55 },
  chains: { name: t`破枷`, lab: 'T03', need: 'B04', cost: rite, time: 55 },
} as const;
export type Discipline = keyof typeof DISCIPLINES;
export const BRANCHES = [
  { base: 'armour', support: 'B01', rite: 'crown', temple: 'F01', escort: 'E01', opening: 'S01', prop: 'A01' },
  { base: 'blood', support: 'B05', rite: 'silk', temple: 'F03', escort: 'E03', opening: 'S03', prop: 'A02' },
  { base: 'blood', support: 'B06', rite: 'dragon', temple: 'F05', escort: 'E05', opening: 'S01', prop: '' },
  { base: 'armour', support: 'B04', rite: 'chains', temple: 'F07', escort: 'B02', opening: 'S03', prop: 'A04' },
] as const;
/** Refinement (data/research.ts REFINE) at the horde's forges: the same tracks, prices and gains as the player's,
 *  open once the forge's own discipline is known. */
export const HORDE_REFINE = {
  weapon: { name: t`利爪`, lab: 'T01', need: 'blood' },
  armor: { name: t`坚皮`, lab: 'T02', need: 'armour' },
  fort: { name: t`骨城`, lab: 'T02', need: 'armour' },
} as const satisfies Record<TechKey, { name: string; lab: string; need: Discipline }>;
export const REFINE_PRICE = price(60, 25, 12);
export const HELPERS = {
  H01: { name: t`缝尸工匠`, home: 'hive', cost: price(22, 0, 0), time: 12, type: 0 },
  H02: { name: t`食腐搬运兽`, home: 'R02', cost: price(28, 4, 0), time: 15, type: 2 },
  H03: { name: t`腐眼侦察者`, home: 'nest', cost: price(18, 0, 0), time: 10, type: 1 },
  H04: { name: t`亡骸督军`, home: 'T04', cost: price(55, 14, 4), time: 25, type: 2 },
} as const;
export type Helper = keyof typeof HELPERS;
