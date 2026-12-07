// Weather and biome of the map (view only, data/weather.ts): rain or snow falling around the camera target, fog
// density, wet ground, snow cover (shader uniforms uSnow / uWet read by the ground, trees and grass).
import { type Fall, weatherFall } from '@wc3dev/render';
import type * as THREE from 'three/webgpu';
import { CAM } from './camera.ts';
import { STAGE } from './data/view.ts';
import { WEATHER_LOOK } from './data/weather.ts';
import { MAP } from './grid.ts';
import { groundY } from './heights.ts';
import { nightSnap } from './night-view.ts';
import { scene } from './render.ts';
import { GU } from './uniforms.ts';

const falls = new Map<object, Fall>();
for (const w of Object.values(WEATHER_LOOK))
  if (w.fall && !falls.has(w.fall)) {
    const f = weatherFall(w.fall, GU.uTime);
    falls.set(w.fall, f);
    scene.add(f.sprite);
  }

/** Sets the map's weather and biome (after genMap). */
export function weatherBuild(): void {
  const w = WEATHER_LOOK[MAP.weather];
  for (const [look, f] of falls) f.show(look === w.fall ? 1 : 0);
  (scene.fog as THREE.FogExp2).density = STAGE.fog.density * w.fog;
  GU.uWet.value = w.wet;
  GU.uSnow.value = MAP.biome === 'snow' ? 1 : 0;
  nightSnap();
}

/** Per frame: the falling box follows the camera target. */
export function weatherStep(): void {
  const w = WEATHER_LOOK[MAP.weather];
  const f = w.fall && falls.get(w.fall);
  if (!f || !w.fall) return;
  f.centre.set(CAM.tx, groundY(CAM.tx, CAM.tz) + w.fall.box[1] / 2, CAM.tz);
}
