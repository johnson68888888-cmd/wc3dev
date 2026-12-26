// Hand-made layers of the last two default maps (format: map-layer.ts): each map's landmarks, fixed camps, zones
// and night events. Anchors follow the preset's generated terrain (plateaus, coasts), checked by map-layers.test.ts.

import { t } from '../i18n/t.ts';
import type { MapLayer } from './map-layer.ts';

/** 凛冬长峡: three boss camps guarding hoards across a huge snowfield, outpost towers, a bounty for all three. */
export const WINTER_GORGE = {
  domains: ['court', 'canyon'],
  sites: [
    {
      id: 'hoard_nw',
      kind: 'cache',
      at: [-0.38, -0.42],
      name: t`北岭宝库`,
      gold: 300,
      loot: 'midBoss',
      guard: 'boss_nw',
    },
    { id: 'hoard_se', kind: 'cache', at: [0.3, 0.32], name: t`南岭宝库`, gold: 300, loot: 'midBoss', guard: 'boss_se' },
    { id: 'hoard_e', kind: 'cache', at: [0.74, -0.12], name: t`东原宝库`, gold: 300, loot: 'midBoss', guard: 'boss_e' },
    { id: 'post_w', kind: 'tower', at: [-0.72, 0.1], name: t`西关哨塔` },
    { id: 'post_s', kind: 'tower', at: [0.05, 0.72], name: t`南关哨塔` },
  ],
  camps: [
    { id: 'boss_nw', at: [-0.46, -0.5], tier: 2, boss: true },
    { id: 'boss_se', at: [0.38, 0.4], tier: 2, boss: true },
    { id: 'boss_e', at: [0.82, -0.2], tier: 2, boss: true },
  ],
  randomCamps: 1.5,
  zones: [],
  triggers: [
    {
      when: { bosses: true },
      do: [{ say: t`三大首领尽数伏诛！悬赏 600 金已送达`, tone: 'good' }, { gold: 600 }, { runes: 4 }],
    },
  ],
  features: [
    t`三座首领营地：腐化巨尸首领带队，各守一座宝库（必掉高品质装备）`,
    t`击败全部三位首领：悬赏 600 金和 4 个符文`,
    t`野怪营地数量是普通地图的 1.5 倍，西、南两座关隘哨塔`,
  ],
} as const satisfies MapLayer;

/** 无尽原野: supply drops every dawn, open mines that get raided, horde nights. */
export const ENDLESS_PLAINS = {
  sites: [
    { id: 'mine_nw', kind: 'mine', at: [-0.55, -0.55], name: t`西北金矿` },
    { id: 'mine_ne', kind: 'mine', at: [0.55, -0.55], name: t`东北金矿` },
    { id: 'mine_sw', kind: 'mine', at: [-0.55, 0.55], name: t`西南金矿` },
    { id: 'mine_se', kind: 'mine', at: [0.6, 0.6], name: t`东南金矿` },
  ],
  camps: [],
  randomCamps: 1,
  zones: [],
  triggers: [
    {
      when: { every: 1, from: 1, at: 'dawn' },
      do: [{ say: t`补给空投：原野上出现了新的符文`, tone: 'good' }, { runes: 2 }],
    },
    {
      when: { every: 2, from: 2, at: 'night' },
      do: [{ spawn: 'walker', n: 5, at: { held: ['mine'] } }],
    },
    {
      when: { every: 3, from: 3, at: 'night' },
      do: [
        { say: t`尸潮之夜：今夜四面八方都有额外的尸群涌来`, tone: 'warn' },
        { spawn: 'walker', n: 16, at: { sides: true } },
        { spawn: 'runner', n: 8, at: { sides: true } },
      ],
    },
  ],
  features: [
    t`四座无人看守的金矿，先到先得；第 2 夜起每隔一夜遭尸群突袭`,
    t`每个黎明补给空投：原野上多出符文`,
    t`每第 3 夜尸潮之夜：额外的尸群从四面涌来`,
  ],
} as const satisfies MapLayer;
