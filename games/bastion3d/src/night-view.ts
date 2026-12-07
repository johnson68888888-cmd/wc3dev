// Night look (data/weather.ts NIGHT_LOOK): lights dim and a reddish fog closes in while G.night; items on the ground
// (G.loot) glint so the hero can find them. View only.
import { lerp } from '@wc3dev/core';
import * as THREE from 'three/webgpu';
import { STAGE } from './data/view.ts';
import { NIGHT_LOOK as L, WEATHER_LOOK } from './data/weather.ts';
import { G } from './game-state.ts';
import { MAP } from './grid.ts';
import { groundY } from './heights.ts';
import { fxSparks } from './particles.ts';
import { scene, stage } from './render.ts';

const hemi = scene.children.find((o): o is THREE.HemisphereLight => o instanceof THREE.HemisphereLight);
const fogC = new THREE.Color(...STAGE.fog.color);
const nightC = new THREE.Color(...L.fogColor);
/** 0 day .. 1 night, eased */
let k = 0;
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
  for (const l of G.loot.drops) fxSparks(l.x, groundY(l.x, l.z) + L.glint.y, l.z, L.glint.n, L.glint.spd);
}

/** Sets the look for the current state at once (new game, load). */
export function nightSnap(): void {
  k = G.night ? 1 : 0;
  applyLook();
}

function applyLook(): void {
  stage.moon.intensity = STAGE.moon.intensity * lerp(1, L.moon, k);
  stage.key.intensity = STAGE.key.intensity * lerp(1, L.fill, k);
  if (hemi) hemi.intensity = STAGE.hemi.intensity * lerp(1, L.fill, k);
  const fog = scene.fog as THREE.FogExp2;
  fog.density = STAGE.fog.density * WEATHER_LOOK[MAP.weather].fog * lerp(1, L.fog, k);
  stage.fog.copy(fogC).lerp(nightC, k);
  fog.color.copy(stage.fog);
  if (scene.background instanceof THREE.Color) scene.background.copy(stage.fog);
}
