// Hand-made layers of the first five default maps (format: map-layer.ts): each map's landmarks, fixed camps, zones
// and night events. Anchors follow the preset's generated terrain (plateaus, coasts), checked by map-layers.test.ts.

import { t } from '../i18n/t.ts';
import type { MapLayer } from './map-layer.ts';

/** 环谷要塞: four plateau gold mines held against raids, a healing spring in the cross valley. */
export const RING_FORTRESS = {
  sites: [
    { id: 'mine_nw', kind: 'mine', at: [-0.5, -0.48], name: t`西北金矿` },
    { id: 'mine_ne', kind: 'mine', at: [0.48, -0.5], name: t`东北金矿` },
    { id: 'mine_sw', kind: 'mine', at: [-0.5, 0.46], name: t`西南金矿` },
    { id: 'mine_se', kind: 'mine', at: [0.46, 0.46], name: t`东南金矿` },
    { id: 'spring', kind: 'shrine', at: [0, 0], name: t`谷心圣泉` },
  ],
  camps: [
    { at: [-0.6, -0.58], tier: 1 },
    { at: [0.58, -0.6], tier: 1 },
    { at: [-0.6, 0.56], tier: 1 },
    { at: [0.56, 0.56], tier: 1 },
  ],
  randomCamps: 0.5,
  zones: [],
  triggers: [
    {
      when: { every: 2, from: 3, at: 'night' },
      do: [
        { say: t`尸群嗅到了金矿的动静：无人守卫的矿点会被夺走！`, tone: 'warn' },
        { spawn: 'runner', n: 4, at: { held: ['mine'] } },
      ],
    },
    { when: { site: 'spring' }, do: [{ say: t`谷心圣泉已占领：附近的部队持续恢复生命`, tone: 'good' }] },
  ],
  features: [
    t`四座台地金矿各有腐尸巢穴把守，占领后每 5 秒 +9 金`,
    t`谷心圣泉：占领后，泉边的部队持续回血`,
    t`第 3 夜起每隔一夜，疾尸突袭已占领的金矿，无人驻守的矿点会失守`,
  ],
} as const satisfies MapLayer;

/** 孤城王座: four corner tower ruins behind altar camps, blood moons every fourth night. */
export const CITADEL_THRONE = {
  sites: [
    { id: 'tower_nw', kind: 'tower', at: [-0.6, -0.6], name: t`西北哨塔` },
    { id: 'tower_ne', kind: 'tower', at: [0.6, -0.6], name: t`东北哨塔` },
    { id: 'tower_sw', kind: 'tower', at: [-0.6, 0.6], name: t`西南哨塔` },
    { id: 'tower_se', kind: 'tower', at: [0.6, 0.6], name: t`东南哨塔` },
  ],
  camps: [
    { at: [-0.5, -0.5], tier: 2 },
    { at: [0.5, -0.5], tier: 2 },
    { at: [-0.5, 0.5], tier: 2 },
    { at: [0.5, 0.5], tier: 2 },
  ],
  randomCamps: 0.6,
  zones: [],
  triggers: [
    {
      when: { every: 4, from: 4, at: 'night' },
      do: [{ say: t`血月升起：今夜尸潮移动速度 +35%`, tone: 'warn' }, { surge: 0.35 }],
    },
    {
      when: { every: 4, from: 4, at: 'dawn' },
      do: [{ say: t`血月退去，战场上散落着符文`, tone: 'good' }, { runes: 3 }],
    },
  ],
  features: [
    t`四角山丘的哨塔废墟由尸巫祭坛把守：夺下后自动射击 20 米内的僵尸，并点亮大片视野`,
    t`每第 4 夜血月：尸潮移速 +35%，黎明时战场散落符文`,
  ],
} as const satisfies MapLayer;

/** 铁血峡谷: waves only from east and west, rockfall traps on the canyon floor, champion giants. */
export const IRON_CANYON = {
  sites: [
    { id: 'trap_w2', kind: 'trap', at: [-0.7, 0], name: t`西口落石` },
    { id: 'trap_w1', kind: 'trap', at: [-0.35, 0], name: t`西谷落石` },
    { id: 'trap_e1', kind: 'trap', at: [0.35, 0], name: t`东谷落石` },
    { id: 'trap_e2', kind: 'trap', at: [0.7, 0], name: t`东口落石` },
    { id: 'tower_n', kind: 'tower', at: [-0.5, -0.52], name: t`北岭哨塔` },
    { id: 'tower_s', kind: 'tower', at: [0.42, 0.46], name: t`南岭哨塔` },
  ],
  camps: [
    { at: [-0.6, -0.38], tier: 1 },
    { at: [0.52, 0.56], tier: 1 },
    { id: 'caldera', at: [0.37, -0.62], tier: 2, boss: true },
  ],
  randomCamps: 0.6,
  zones: [],
  waveSides: [0, 1],
  triggers: [
    {
      when: { night: 5 },
      do: [
        { say: t`峡谷深处传来巨响：一头冠军巨尸从峡口出现`, tone: 'warn' },
        { spawn: 'fat', n: 1, at: { sides: true }, rank: 'champion' },
      ],
    },
    {
      when: { night: 8 },
      do: [
        { say: t`两头冠军巨尸同时冲入峡谷！`, tone: 'warn' },
        { spawn: 'fat', n: 2, at: { sides: true }, rank: 'champion' },
      ],
    },
  ],
  features: [
    t`尸潮沿中央峡谷进攻`,
    t`谷底四处落石机关：占领后，僵尸扎堆经过时自动落石，重创并眩晕`,
    t`东北的焚山之主被击败后，首领祭坛可招募熔岩巨像和焚山之主`,
    t`第 5、8 夜冠军巨尸冲谷`,
  ],
} as const satisfies MapLayer;

/** 海湾堡垒: the tide floods the shore at night and the drowned climb out, wrecks to plunder, a lighthouse. */
export const HARBOR_BASTION = {
  sites: [
    { id: 'lighthouse', kind: 'beacon', at: [0.72, 0], name: t`海角灯塔` },
    {
      id: 'wreck_n',
      kind: 'cache',
      appearance: 'wreck',
      at: [0.76, -0.72],
      name: t`北滩沉船`,
      gold: 150,
      loot: 'chief',
    },
    {
      id: 'wreck_s',
      kind: 'cache',
      appearance: 'wreck',
      at: [0.76, 0.72],
      name: t`南滩沉船`,
      gold: 150,
      loot: 'chief',
      guard: 'reef',
    },
    { id: 'mine', kind: 'mine', at: [-0.55, -0.45], name: t`山中金矿` },
    { id: 'court', kind: 'seat', appearance: 'court-palace', at: [0.64, -0.16], name: t`沉没王庭` },
    { id: 'temple', kind: 'beacon', appearance: 'court-temple', at: [0.67, 0.22], name: t`潮汐神殿` },
    { id: 'spring', kind: 'shrine', appearance: 'court-spring', at: [0.72, -0.47], name: t`海神圣泉` },
    { id: 'stele', kind: 'stele', appearance: 'court-stele', at: [0.72, 0.39], name: t`远古海神石碑` },
    {
      id: 'vault',
      kind: 'cache',
      appearance: 'court-vault',
      at: [0.61, 0.84],
      name: t`深渊宝库`,
      gold: 300,
      loot: 'chief',
      guard: 'guard-court-vault',
    },
  ],
  camps: [
    { id: 'reef', at: [0.68, 0.64], tier: 1 },
    { at: [-0.62, -0.36], tier: 1 },
  ],
  randomCamps: 0.6,
  zones: [
    { id: 'tide_n', kind: 'flood', at: [0.8, -0.4], r: 24, off: true },
    { id: 'tide_s', kind: 'flood', at: [0.8, 0.4], r: 24, off: true },
  ],
  triggers: [
    {
      when: { every: 1, from: 2, at: 'night' },
      do: [
        { zone: 'tide_n', on: true },
        { zone: 'tide_s', on: true },
      ],
    },
    {
      when: { every: 1, from: 2, at: 'dawn' },
      do: [
        { zone: 'tide_n', on: false },
        { zone: 'tide_s', on: false },
      ],
    },
    {
      when: { every: 2, from: 3, at: 'night' },
      do: [
        { say: t`涨潮了：溺尸从海岸爬上岸！`, tone: 'warn' },
        { spawn: 'walker', n: 6, at: { zone: 'tide_n' } },
        { spawn: 'walker', n: 6, at: { zone: 'tide_s' } },
      ],
    },
  ],
  features: [
    t`第 2 夜起每晚涨潮：海岸被淹，敌我都会减速`,
    t`第 3 夜起每隔一夜，溺尸从潮水里爬上岸`,
    t`两艘沉船藏着金币和装备，南滩那艘有腐尸巢穴看守`,
    t`海角灯塔：占领后照亮整片海岸`,
    t`沉没王庭：深渊女帝和她的守军占着海岸，击退守军可占领神殿、圣泉和石碑，开启宝库`,
  ],
} as const satisfies MapLayer;

/** 霜脊雪堡: blizzards every third night, campfires that heal, a frozen hoard behind an altar camp. */
export const FROST_CITADEL = {
  sites: [
    { id: 'fire_nw', kind: 'shrine', appearance: 'campfire', at: [-0.64, -0.6], name: t`西北营火` },
    { id: 'fire_sw', kind: 'shrine', appearance: 'campfire', at: [-0.6, 0.6], name: t`西南营火` },
    { id: 'fire_se', kind: 'shrine', appearance: 'campfire', at: [0.56, 0.6], name: t`东南营火` },
    { id: 'hoard', kind: 'cache', at: [0.56, -0.6], name: t`冰封宝库`, gold: 250, loot: 'elite', guard: 'frost' },
  ],
  camps: [{ id: 'frost', at: [0.46, -0.5], tier: 2 }],
  randomCamps: 0.8,
  zones: [],
  triggers: [
    {
      when: { every: 3, from: 3, at: 'night' },
      do: [{ say: t`暴风雪来袭：视野缩短，尸潮步履维艰`, tone: 'warn' }, { weather: 'blizzard' }],
    },
    { when: { camp: 'frost' }, do: [{ say: t`冰封宝库的守卫已倒下，宝库可以打开了`, tone: 'good' }] },
  ],
  features: [
    t`每第 3 夜暴风雪：视野缩短，尸潮减速`,
    t`三处营火：占领后，火边的部队持续回血`,
    t`冰封宝库由尸巫祭坛看守，清掉营地后可开启`,
  ],
} as const satisfies MapLayer;
