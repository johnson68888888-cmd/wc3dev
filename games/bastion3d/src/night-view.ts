// Day / night look (data/weather.ts DAY_LOOK, NIGHT_LOOK): overcast sun by day; dim moonlight and reddish fog at
// night; items on the ground (G.loot) glint so the hero can find them. View only.
import { lerp } from '@wc3dev/core';
import * as THREE from 'three/webgpu';
import { FAR_LIGHT, STAGE } from './data/view.ts';
import { DAY_LOOK as D, NIGHT_LOOK as L, WEATHER_LOOK } from './data/weather.ts';
import { G } from './game-state.ts';
import { glintDrops } from './glint.ts';
import { MAP } from './grid.ts';
import { groundY } from './heights.ts';
import { lightPoolLook } from './light-pool.ts';
import { fxSparks } from './particles.ts';
import { scene, stage } from './render.ts';
import { GU } from './uniforms.ts';

const hemi = scene.children.find((o): o is THREE.HemisphereLight => o instanceof THREE.HemisphereLight);
const farMoon = new THREE.Color();
const fogC = new THREE.Color(...D.fogColor);
const nightC = new THREE.Color(...L.fogColor);
/** [day, night] colour pairs of the lights: day retints, night is the stage's moonlit look */
const MOON_C = [new THREE.Color(...D.sun), new THREE.Color(...STAGE.moon.color)];
const SKY_C = [new THREE.Color(...D.hemiSky), new THREE.Color(...STAGE.hemi.sky)];
const GROUND_C = [new THREE.Color(...D.hemiGround), new THREE.Color(...STAGE.hemi.ground)];
/** 0 day .. 1 night, eased */
let k = 0;
/** The night look now, 0 day .. 1 night. */
export const nightLook = (): number => k;
let glint = 0;

/** Per frame (game time dt): eases the look toward day or night, sparks over items on the ground. */
export function nightView(dt: number): void {
  const want = G.night ? 1 : 0;
  if (k !== want) {
    k = Math.abs(want - k) < 1e-3 ? want : k + (want - k) * Math.min(1, dt * L.rate);
    applyLook();
  }
  glint -= dt;
  if (glint > 0 || !G.loot.drops.length) return;
  glint = L.glint.every;
  glintDrops(G.loot.drops, L.glint.seenR, sparkAt, L.glint.cap);
}

function sparkAt(x: number, z: number): void {
  fxSparks(x, groundY(x, z) + L.glint.y, z, L.glint.n, L.glint.spd);
}

/** Sets the look for the current state at once (new game, load). */
export function nightSnap(): void {
  k = G.night ? 1 : 0;
  applyLook();
}

function applyLook(): void {
  lightPoolLook(k);
  GU.uNight.value = k;
  stage.moon.intensity = STAGE.moon.intensity * lerp(D.light, L.moon, k);
  stage.moon.color.copy(MOON_C[0]).lerp(MOON_C[1], k);
  stage.key.intensity = STAGE.key.intensity * lerp(1, L.fill, k);
  if (hemi) {
    hemi.intensity = STAGE.hemi.intensity * lerp(D.light, L.fill, k);
    hemi.color.copy(SKY_C[0]).lerp(SKY_C[1], k);
    hemi.groundColor.copy(GROUND_C[0]).lerp(GROUND_C[1], k);
  }
  if (hemi) {
    const far = GU.uFarLight.value.copy(hemi.color).lerp(hemi.groundColor, 0.5).multiplyScalar(hemi.intensity);
    far
      .add(farMoon.copy(stage.moon.color).multiplyScalar(stage.moon.intensity * FAR_LIGHT.moon))
      .multiplyScalar(FAR_LIGHT.diffuse);
  }
  const w = WEATHER_LOOK[MAP.weather];
  stage.fogLook.density.value = STAGE.fog.density * w.fog * lerp(1, L.fog, k);
  stage.fogLook.falloff.value = STAGE.fog.falloff * w.fogFalloff;
  stage.fog.copy(fogC).lerp(nightC, k);
  if (scene.background instanceof THREE.Color) scene.background.copy(stage.fog);
}
