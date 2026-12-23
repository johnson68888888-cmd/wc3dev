// Hand-made layers of the last five default maps (format: map-layer.ts): each map's landmarks, fixed camps, zones
// and night events. Anchors follow the preset's generated terrain (plateaus, coasts), checked by map-layers.test.ts.

import { t } from '../i18n/t.ts';
import type { MapLayer } from './map-layer.ts';

/** 绿林台地: plateau lumber camps under ambush, an ancient grove that heals, a thunderstorm that lights the forest. */
export const EMERALD_MESA = {
  sites: [
    { id: 'lumber_nw', kind: 'lumber', at: [-0.5, -0.45], name: t`西北伐木营` },
    { id: 'lumber_ne', kind: 'lumber', at: [0.35, -0.45], name: t`东北伐木营` },
    { id: 'lumber_sw', kind: 'lumber', at: [-0.45, 0.4], name: t`西南伐木营` },
    { id: 'chest', kind: 'cache', at: [0.42, 0.42], name: t`林中宝箱`, gold: 200, loot: 'elite', guard: 'grove' },
  ],
  camps: [
    { id: 'grove', at: [0.5, 0.5], tier: 2 },
    { id: 'crown-stag', at: [0, 0.74], tier: 2, boss: true },
  ],
  randomCamps: 0.7,
  zones: [{ id: 'grove', kind: 'sanctum', at: [0.325, 0.15], r: 12 }],
  triggers: [
    {
      when: { every: 2, from: 2, at: 'night' },
      do: [
        { say: t`林中传来窸窣声：疾尸伏击伐木营！`, tone: 'warn' },
        { spawn: 'runner', n: 3, at: { held: ['lumber'] } },
      ],
    },
    {
      when: { night: 6 },
      do: [{ say: t`雷暴之夜：闪电劈向尸潮，也会点燃森林`, tone: 'warn' }, { weather: 'storm' }],
    },
  ],
  features: [
    t`三座台地伐木营：占领后每 5 秒 +7 木`,
    t`古树圣地：站在里面的部队持续回血`,
    t`第 2 夜起每隔一夜，疾尸伏击已占领的伐木营`,
    t`第 6 夜雷暴：闪电劈向尸潮，林火随时可能燃起`,
    t`林中宝箱由尸巫祭坛看守`,
    t`南面密林深处有荆冠鹿王：靠近他的部队走得慢、回血减半，击败可得大量金币`,
  ],
} as const satisfies MapLayer;

/** 月牙海峡: storms over the strait, two lighthouses, swampy fords that slow the horde. */
export const CRESCENT_STRAIT = {
  sites: [
    { id: 'light_n', kind: 'beacon', at: [0.7, -0.45], name: t`北岬灯塔` },
    { id: 'light_s', kind: 'beacon', at: [0.7, 0.45], name: t`南岬灯塔` },
    { id: 'mine', kind: 'mine', at: [-0.5, 0.35], name: t`岭下金矿` },
    { id: 'tower', kind: 'tower', at: [0.15, -0.55], name: t`海峡哨塔` },
  ],
  camps: [
    { at: [-0.6, 0.45], tier: 1 },
    { at: [0.25, -0.62], tier: 1 },
  ],
  randomCamps: 0.6,
  zones: [
    { id: 'ford_w', kind: 'swamp', at: [-0.2, 0], r: 11 },
    { id: 'ford_e', kind: 'swamp', at: [0.42, 0], r: 11 },
  ],
  triggers: [
    {
      when: { every: 3, from: 2, at: 'night' },
      do: [{ say: t`海峡上空雷暴大作：闪电劈向尸群`, tone: 'good' }, { weather: 'storm' }],
    },
  ],
  features: [
    t`第 2 夜起每 3 夜一场雷暴，闪电专劈尸群`,
    t`两处沼泽浅滩：敌我都会减速，是天然的伏击点`,
    t`南北两座灯塔照亮海岸，海峡哨塔守住北岭`,
  ],
} as const satisfies MapLayer;

/** 迷雾高地: fog giants stalk the nights, braziers burn the fog away, a marsh on the western lakes; the sky forge holds
 *  the heights round the valley. */
export const MIST_HIGHLANDS = {
  sites: [
    { id: 'fire_nw', kind: 'beacon', at: [-0.5, -0.45], name: t`西北火盆` },
    { id: 'fire_ne', kind: 'beacon', at: [0.3, -0.55], name: t`东北火盆` },
    { id: 'fire_se', kind: 'beacon', at: [0.3, 0.35], name: t`东南火盆` },
    { id: 'palace', kind: 'seat', appearance: 'sky-palace', at: [-0.85, -0.82], name: t`龙皇神庭` },
    { id: 'hive', kind: 'beacon', appearance: 'sky-hive', at: [-0.48, 0.81], name: t`三联机兵巢` },
    { id: 'shrine', kind: 'beacon', appearance: 'sky-shrine', at: [0.81, -0.28], name: t`苍穹能源圣殿` },
    { id: 'works', kind: 'beacon', appearance: 'sky-works', at: [0.23, 0.8], name: t`龙脊机械工坊` },
    {
      id: 'vault',
      kind: 'cache',
      appearance: 'sky-vault',
      at: [0.84, -0.87],
      name: t`星核宝库`,
      gold: 500,
      loot: 'chief',
    },
  ],
  camps: [
    { at: [-0.35, 0.42], tier: 1 },
    { at: [0.4, -0.45], tier: 0 },
  ],
  randomCamps: 0.7,
  zones: [{ id: 'marsh', kind: 'swamp', at: [-0.82, 0], r: 14 }],
  triggers: [
    {
      when: { every: 2, from: 2, at: 'night' },
      do: [
        { say: t`浓雾中传来沉重的脚步声：迷雾巨尸出现了`, tone: 'warn' },
        { spawn: 'fat', n: 1, at: { sides: true }, rank: 'champion' },
      ],
    },
  ],
  features: [
    t`三座高地火盆：占领后驱散周围 42 米的浓雾`,
    t`第 2 夜起每隔一夜，迷雾巨尸从雾中袭来`,
    t`西侧湖畔沼泽拖慢一切`,
    t`苍穹机械神庭盘踞四周高地：苍翼龙皇坐镇神庭，击退守军可占领机兵巢、圣殿和工坊，开启宝库`,
  ],
} as const satisfies MapLayer;

/** 凛冬长峡: three boss camps guarding hoards across a huge snowfield, outpost towers, a bounty for all three. */
export const WINTER_GORGE = {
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
