// Weather and biome of the map (view only, data/weather.ts): rain or snow falling around the camera target, fog
// density, wet ground, snow cover (shader uniforms uSnow / uWet read by the ground, trees and grass), the weather's
// sound, the wind (wind-state.ts, shader uniforms uWindDir / uWindAmp), and lightning with thunder while it rains (only
// with sound on and drawing).
import { type Fall, FlashLights, weatherFall } from '@wc3dev/render';
import { CAM } from './camera.ts';
import { STORM, WEATHER_LOOK } from './data/weather.ts';
import { NO_DRAW } from './env.ts';
import { fireLevel } from './fire-sound.ts';
import { G } from './game-state.ts';
import { MAP } from './grid.ts';
import { groundY } from './heights.ts';
import { nightSnap } from './night-view.ts';
import { PREFS } from './prefs.ts';
import { scene } from './render.ts';
import { Snd } from './sound.ts';
import { Storm } from './storm.ts';
import { GU } from './uniforms.ts';
import { wind } from './wind-state.ts';

const falls = new Map<object, Fall>();
for (const w of Object.values(WEATHER_LOOK))
  if (w.fall && !falls.has(w.fall)) {
    const f = weatherFall(w.fall, GU.uTime);
    falls.set(w.fall, f);
    scene.add(f.sprite);
  }

const bolt = new FlashLights({ n: 1, color: STORM.color, range: STORM.range, decay: STORM.decay });
scene.add(bolt.group);
let storm: Storm | null = null;
/** Seconds until the second flicker of the last strike (0: none pending) and its power. */
let flicker = 0;
let flickerPower = 0;

/** Sets the map's weather and biome (after genMap). */
export function weatherBuild(): void {
  const w = WEATHER_LOOK[MAP.weather];
  for (const [look, f] of falls) f.show(look === w.fall ? PREFS.weatherDensity : 0);
  GU.uWet.value = w.wet;
  GU.uSnow.value = MAP.biome === 'snow' ? 1 : 0;
  Snd.setWeather(MAP.weather);
  storm = MAP.weather === 'rain' ? new Storm(MAP.seed) : null;
  flicker = 0;
  wind.reset(MAP.seed, MAP.weather);
  nightSnap();
}

/** Per frame (real time dt): the falling box follows the camera target; lightning and thunder while it rains. */
export function weatherStep(dt: number): void {
  wind.step(dt, G.time);
  GU.uWindDir.value.set(Math.cos(wind.dir), Math.sin(wind.dir));
  GU.uWindAmp.value = wind.amp;
  GU.uWaterT.value = wind.waterT;
  const w = WEATHER_LOOK[MAP.weather];
  const f = w.fall && falls.get(w.fall);
  if (f && w.fall) f.show(PREFS.weatherDensity);
  if (f && w.fall) f.centre.set(CAM.tx, groundY(CAM.tx, CAM.tz) + w.fall.box[1] / 2, CAM.tz);
  bolt.step(dt);
  if (!NO_DRAW && Snd.on) Snd.setFire(fireLevel(CAM.tx, CAM.tz));
  if (!storm || NO_DRAW || !Snd.on) return;
  if (flicker > 0) {
    flicker -= dt;
    if (flicker <= 0) flash(flickerPower);
  }
  if (!storm.step(dt)) return;
  flash(storm.power);
  flicker = STORM.flicker;
  flickerPower = storm.power * 0.6;
  Snd.thunder(storm.dist);
}

function flash(k: number): void {
  bolt.fire(CAM.tx, groundY(CAM.tx, CAM.tz) + STORM.h, CAM.tz, STORM.power * k);
}
