// Shared shader inputs (TSL uniforms) set by the view: time, boss rage, ground impacts, territory, map half-size,
// snow, wetness and wind.
import { Impacts } from '@wc3dev/render';
import { uniform } from 'three/tsl';
import * as THREE from 'three/webgpu';

export const GU = {
  uTime: uniform(0),
  uRage: uniform(0),
  uShowTerr: uniform(0),
  /** half the map edge, m (world.ts sets it per map) */
  uMapHalf: uniform(0),
  /** snow biome 0..1 and ground wetness 0..1 (weather-view.ts sets them per map) */
  uSnow: uniform(0),
  uWet: uniform(0),
  /** wind direction (unit x, z) and strength 0..1 (weather-view.ts sets them from wind-state.ts) */
  uWindDir: uniform(new THREE.Vector2(1, 0)),
  uWindAmp: uniform(0),
  /** water ripple clock, wind-scaled and accumulated on the CPU (wind-state.ts waterT) */
  uWaterT: uniform(0),
  /** 0 day .. 1 night, eased (night-view.ts); lit windows scale by it */
  uNight: uniform(0),
  /** ambient colour the unlit farthest zombies are tinted with (night-view.ts keeps it at the day / night look) */
  uFarLight: uniform(new THREE.Color(0.1, 0.1, 0.1)),
};
/** Ground crack slots (fxCrack cycles through them). */
export const IMPACTS = new Impacts(4);
