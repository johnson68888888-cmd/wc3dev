// Map view: rebuilds what the map shapes (terrain, water, splat, forest, grass, ground textures, minimap,
// weather) when it changes.

import { loadTick } from '../app/engine-bridge.ts';
import { BLD } from '../buildings/buildings.ts';
import { minimapBase } from '../minimap/minimap.ts';
import { GU } from '../render/uniforms.ts';
import { loadFir } from '../trees/fir-glb.ts';
import { forestBuild, PINE_H } from '../trees/trees.ts';
import { weatherBuild } from '../weather/weather-view.ts';
import { cliffBuild } from './cliff-view.ts';
import { cornerTexBuild } from './corner-tex.ts';
import { grassBuild } from './grass.ts';
import { HALF, LAYOUT, MAP } from './grid.ts';
import { groundBuild } from './ground.ts';
import { siteMap, siteUpdate } from './site.ts';
import { splatBake } from './splat.ts';
import { waterBuild } from './water-view.ts';

let built = -1;
let building: Promise<void> | null = null;

async function rebuild(): Promise<void> {
  built = LAYOUT.mapVer;
  GU.uMapHalf.value = HALF;
  await loadTick(56, '构建地形网格…');
  groundBuild();
  cornerTexBuild();
  waterBuild();
  await loadTick(70, '烘焙地表与迷雾…');
  await Promise.all([splatBake(MAP.seed), cliffBuild()]);
  siteMap();
  siteUpdate(BLD);
  await loadTick(80, '种植树木与草地…');
  await loadFir(PINE_H);
  forestBuild();
  grassBuild(MAP.seed);
  minimapBase();
  weatherBuild();
}

/** Brings the view up to the map on the grid; null when it already shows it, else resolves once rebuilt. */
export function worldView(): Promise<void> | null {
  if (built === LAYOUT.mapVer) return building;
  building = rebuild().finally(() => {
    building = null;
  });
  return building;
}

/** A rebuild is under way (its GPU bake not read back yet). */
export const worldBuilding = (): boolean => building !== null;
