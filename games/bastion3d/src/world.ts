// Map view: rebuilds what the map shapes (terrain, water, splat, forest, grass, ground textures, minimap,
// weather) when it changes.
import { BLD } from './buildings.ts';
import { cornerTexBuild } from './corner-tex.ts';
import { loadTick } from './engine-bridge.ts';
import { grassBuild } from './grass.ts';
import { HALF, LAYOUT, MAP } from './grid.ts';
import { groundBuild } from './ground.ts';
import { minimapBase } from './minimap.ts';
import { siteMap, siteUpdate } from './site.ts';
import { splatBake } from './splat.ts';
import { forestBuild } from './trees.ts';
import { GU } from './uniforms.ts';
import { waterBuild } from './water-view.ts';
import { weatherBuild } from './weather-view.ts';

let built = -1;
let building: Promise<void> | null = null;

async function rebuild(): Promise<void> {
  built = LAYOUT.mapVer;
  GU.uMapHalf.value = HALF;
  await loadTick(56, '正在构建 3D 地形、悬崖与水面网格…');
  groundBuild();
  cornerTexBuild();
  waterBuild();
  await loadTick(70, '正在烘焙地表纹理与战争迷雾…');
  await splatBake(MAP.seed);
  siteMap();
  siteUpdate(BLD);
  await loadTick(80, '正在种植林海植被与战场草地…');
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
