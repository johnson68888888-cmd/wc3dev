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
    map: spec({ seed: 2026, relief: 'highland', water: 'lakes' }),
    layer: RING_FORTRESS,
  },
  {
    id: 'citadel_throne',
    name: t`孤城王座`,
    map: spec({ seed: 3108, relief: 'citadel', water: 'none' }),
    layer: CITADEL_THRONE,
  },
  {
    id: 'iron_canyon',
    name: t`铁血峡谷`,
    map: spec({ seed: 4219, relief: 'ridge', water: 'none' }),
    layer: IRON_CANYON,
  },
  {
    id: 'harbor_bastion',
    name: t`海湾堡垒`,
    map: spec({ seed: 5502, relief: 'highland', water: 'sea' }),
    layer: HARBOR_BASTION,
  },
  {
    id: 'frost_citadel',
    name: t`霜脊雪堡`,
    map: spec({ seed: 6188, relief: 'citadel', water: 'lakes', trees: 'dense', biome: 'snow', weather: 'snow' }),
    layer: FROST_CITADEL,
  },
  {
    id: 'emerald_mesa',
    name: t`绿林台地`,
    map: spec({ seed: 7304, relief: 'highland', water: 'lakes', trees: 'lush' }),
    layer: EMERALD_MESA,
  },
  {
    id: 'crescent_strait',
    name: t`月牙海峡`,
    map: spec({ seed: 8041, relief: 'ridge', water: 'sea', weather: 'rain' }),
    layer: CRESCENT_STRAIT,
  },
  {
    id: 'mist_highlands',
    name: t`迷雾高地`,
    map: spec({ seed: 9127, relief: 'highland', water: 'lakes', trees: 'dense', weather: 'fog' }),
    layer: MIST_HIGHLANDS,
  },
  {
    id: 'winter_gorge',
    name: t`凛冬长峡`,
    map: spec({ seed: 10452, size: 'huge', relief: 'ridge', water: 'none', trees: 'sparse', biome: 'snow' }),
    layer: WINTER_GORGE,
  },
  {
    id: 'endless_plains',
    name: t`无尽原野`,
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
