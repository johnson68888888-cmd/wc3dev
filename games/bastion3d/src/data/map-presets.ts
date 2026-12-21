// 10 curated Warcraft III-style battleground presets with structured highland/citadel/ridge layouts and verified seeds.

import { t } from '../i18n/t.ts';
import { battleFront } from './fronts.ts';
import { DEFAULT_MAP, type MapSpec } from './map.ts';
import type { MapLayer } from './map-layer.ts';
import { CITADEL_THRONE, FROST_CITADEL, HARBOR_BASTION, IRON_CANYON, RING_FORTRESS } from './map-layers-a.ts';
import { CRESCENT_STRAIT, EMERALD_MESA, ENDLESS_PLAINS, MIST_HIGHLANDS, WINTER_GORGE } from './map-layers-b.ts';

/** A named preset map shown in the launcher's quick map gallery. */
export interface MapPreset {
  readonly id: string;
  readonly name: string;
  readonly tag: string;
  readonly desc: string;
  readonly map: MapSpec;
  /** its landmarks, fixed camps, zones and events (map-layer.ts) */
  readonly layer: MapLayer;
}

const spec = (patch: Partial<MapSpec>): MapSpec => ({ ...DEFAULT_MAP, size: 'large', spawn: 'pick', ...patch });

/** Ten curated default maps spanning all four terrain structures, coasts, lakes, biomes and tactical paces. */
export const MAP_PRESETS: readonly MapPreset[] = [
  {
    id: 'ring_fortress',
    name: t`环谷要塞`,
    tag: t`经典平衡`,
    desc: t`四象限宽敞高地环绕中央十字谷地与湖泊，每座主台地配双坡道隘口，攻守与发育最均衡。`,
    map: spec({ seed: 2026, relief: 'highland', water: 'lakes' }),
    layer: RING_FORTRESS,
  },
  {
    id: 'citadel_throne',
    name: t`孤城王座`,
    tag: t`中央天险`,
    desc: t`地图正中矗立超大双层孤城台地，四面规整宽坡道衔接外围平原与四角炮台丘，体验铁桶死守。`,
    map: spec({ seed: 3108, relief: 'citadel', water: 'none' }),
    layer: CITADEL_THRONE,
  },
  {
    id: 'iron_canyon',
    name: t`铁血峡谷`,
    tag: t`峡谷卡口`,
    desc: t`双翼四座阶梯山脊夹击中央大峡谷，高地箭塔与投石机居高临下覆盖整条尸潮通道。`,
    map: spec({ seed: 4219, relief: 'ridge', water: 'none' }),
    layer: IRON_CANYON,
  },
  {
    id: 'harbor_bastion',
    name: t`海湾堡垒`,
    tag: t`海防重炮`,
    desc: t`一侧天然海岸零刷怪，可在海边兴建 3 级要塞渔港解锁岸防重炮，内陆背山高地纵深布防。`,
    map: spec({ seed: 5502, relief: 'highland', water: 'sea' }),
    layer: HARBOR_BASTION,
  },
  {
    id: 'frost_citadel',
    name: t`霜脊雪堡`,
    tag: t`雪原孤城`,
    desc: t`大雪积雪拖慢尸潮冲锋节奏，中央双层雪堡配合茂密林海与冻湖，稳扎稳打决战尸王。`,
    map: spec({ seed: 6188, relief: 'citadel', water: 'lakes', trees: 'dense', biome: 'snow', weather: 'snow' }),
    layer: FROST_CITADEL,
  },
  {
    id: 'emerald_mesa',
    name: t`绿林台地`,
    tag: t`林海暴木`,
    desc: t`密林覆盖宽阔环谷台地，升级 3 级蒸汽锯木厂可轻松拉满木材产能，快速爆兵爆塔。`,
    map: spec({ seed: 7304, relief: 'highland', water: 'lakes', trees: 'lush' }),
    layer: EMERALD_MESA,
  },
  {
    id: 'crescent_strait',
    name: t`月牙海峡`,
    tag: t`海峡双防`,
    desc: t`双翼山脊直通海湾平原，雨夜中将山脊高地火力与海港重炮连成交叉火网。`,
    map: spec({ seed: 8041, relief: 'ridge', water: 'sea', weather: 'rain' }),
    layer: CRESCENT_STRAIT,
  },
  {
    id: 'mist_highlands',
    name: t`迷雾高地`,
    tag: t`紧凑快战`,
    desc: t`192 米紧凑浓雾环谷图，交战节奏更快，善用火盆与高地俯射压制迷雾中逼近的尸潮。`,
    map: spec({ seed: 9127, size: 'medium', relief: 'highland', water: 'lakes', trees: 'dense', weather: 'fog' }),
    layer: MIST_HIGHLANDS,
  },
  {
    id: 'winter_gorge',
    name: t`凛冬长峡`,
    tag: t`史诗大图`,
    desc: t`320 米超大雪原长峡战场，拥有更宽广的阶梯要塞与海量野怪营地，适合英雄远征与多线外扩。`,
    map: spec({ seed: 10452, size: 'huge', relief: 'ridge', water: 'none', trees: 'sparse', biome: 'snow' }),
    layer: WINTER_GORGE,
  },
  {
    id: 'endless_plains',
    name: t`无尽原野`,
    tag: t`全面地图`,
    desc: t`512 米湖畔平原，探索全部中立地标、雇佣兵营、野怪和世界首领。`,
    map: spec({ seed: 11808, size: 'vast', relief: 'flat', water: 'lakes' }),
    layer: ENDLESS_PLAINS,
  },
];

/** Returns the curated preset matching every field of `m` but the fog of war (with the fog off it is still that map,
 *  its layer included), or undefined when customised. */
export function findMapPreset(m: MapSpec): MapPreset | undefined {
  if (battleFront(m)) return MAP_PRESETS.find((p) => p.map.seed === m.seed);
  return MAP_PRESETS.find(
    (p) =>
      p.map.seed === m.seed &&
      p.map.size === m.size &&
      p.map.spawn === m.spawn &&
      p.map.trees === m.trees &&
      p.map.water === m.water &&
      p.map.relief === m.relief &&
      p.map.biome === m.biome &&
      p.map.weather === m.weather,
  );
}
