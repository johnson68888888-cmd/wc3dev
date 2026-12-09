// Map view: rebuilds what the map shapes (terrain, water, splat, forest, grass, ground textures, minimap,
// weather) when it changes.
import { BLD } from './buildings.ts';
import { cornerTexBuild } from './corner-tex.ts';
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
  groundBuild();
  cornerTexBuild();
  waterBuild();
  await splatBake(MAP.seed);
  siteMap();
  siteUpdate(BLD);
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

/** Runs `then` once the view shows the map on the grid: right away when it already does. */
export function afterWorld(then: () => void): Promise<void> | undefined {
  const p = worldView();
  if (!p) {
    then();
    return undefined;
  }
  return p.then(then);
}
