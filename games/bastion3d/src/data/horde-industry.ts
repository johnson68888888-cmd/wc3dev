// Prices, operating limits and branches of the horde economy.

import { t } from '../i18n/t.ts';
import { price } from './horde-sites.ts';
export const INDUSTRY = {
  start: price(120, 25, 0),
  cap: [650, 300, 160],
  store: [300, 150, 80],
  yield: [8, 5, 2],
  rate: [60, 75, 100, 115, 130],
  soldiers: [3, 5, 8, 12, 16],
  interval: [120, 90, 65, 50, 35],
  fronts: [1, 2, 2, 3, 4],
  rounds: [1, 2, 6, 12, 12],
  cooldown: 150,
  retry: 0.5,
  rebirth: 0.5,
  maxTax: 2.5,
  reserve: 100,
  intel: 180,
  rally: 25,
  working: 0.5,
  convene: [20, 30, 60, 105, 155],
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
  { base: 'blood', support: 'B06', rite: 'dragon', temple: 'F05', escort: 'E05', opening: 'S01', prop: 'A03' },
  { base: 'armour', support: 'B04', rite: 'chains', temple: 'F07', escort: 'B02', opening: 'S03', prop: 'A04' },
] as const;
export const HELPERS = {
  H01: { name: t`缝尸工匠`, home: 'hive', cost: price(22, 0, 0), time: 12, type: 0 },
  H02: { name: t`食腐搬运兽`, home: 'R02', cost: price(28, 4, 0), time: 15, type: 2 },
  H03: { name: t`腐眼侦察者`, home: 'nest', cost: price(18, 0, 0), time: 10, type: 1 },
  H04: { name: t`亡骸督军`, home: 'T04', cost: price(55, 14, 4), time: 25, type: 2 },
} as const;
export type Helper = keyof typeof HELPERS;
