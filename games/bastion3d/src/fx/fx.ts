// One-shot effects: shock rings, impact flashes, flying debris, ground cracks, blood decals; stepFx drives them.
import { blobGeo, lumpy } from '@wc3dev/procgeo';
import { Debris, DUST_RING, FlashLights, HOT_RING, ShockRings } from '@wc3dev/render';
import { IMPACT } from '../data/fx.ts';
import { stepFlames } from '../fire/flames.ts';
import { M } from '../render/materials.ts';
import { scene } from '../render/render.ts';
import { GU, IMPACTS } from '../render/uniforms.ts';
import { groundY } from '../world/heights.ts';
import { clearParticles, R, stepParticles } from './particles.ts';

const { hot: HOT, dust: DUST, flash: FLASH, debris: DEBRIS } = IMPACT;
const hotRings = new ShockRings(IMPACT.rings, HOT_RING);
const dustRings = new ShockRings(IMPACT.rings, DUST_RING);
scene.add(hotRings.mesh, dustRings.mesh);
/** Dust ring (and a hot inner ring unless `hot` is false). */
export function fxShock(x: number, z: number, size: number, hot = true): void {
  const g = groundY(x, z);
  if (hot) hotRings.fire(x, g + HOT.y, z, size, HOT.life);
  dustRings.fire(x, g + DUST.y, z, size * DUST.scale, DUST.life);
}

const flashes = new FlashLights(FLASH);
scene.add(flashes.group);
export function fxFlash(x: number, y: number, z: number, power: number, color?: number): void {
  flashes.fire(x, y, z, power, color);
}

/** Rocks and splinters thrown up from (x, z). */
const debris = new Debris(blobGeo(lumpy(1, 0.7, 0.9, 0.4, 2), 10, 8), M.rock, DEBRIS.max, R, undefined, groundY);
debris.mesh.castShadow = true;
debris.mesh.receiveShadow = true;
scene.add(debris.mesh);
export function fxDebris(x: number, z: number, n: number, spd = 6, size = 0.15): void {
  debris.burst(x, groundY(x, z) + DEBRIS.y, z, n, spd, size * DEBRIS.s0, size * DEBRIS.s1, DEBRIS.life);
}

/** Ground cracks at (x, z): cycles through the ground shader's impact slots. */
export function fxCrack(x: number, z: number, strength = 1): void {
  IMPACTS.add(x, z, GU.uTime.value, strength);
}

/** Clear the previous fight while keeping the shader clock and GPU objects. */
export function clearImpacts(): void {
  IMPACTS.clear();
  debris.clear();
  flashes.clear();
  hotRings.clear();
  dustRings.clear();
  clearParticles();
}

/** More per-frame effect steps (skill-fx.ts), run before the flame batch is drawn so they can add flames. */
const steps: ((dt: number) => void)[] = [];
export function onFxStep(f: (dt: number) => void): void {
  steps.push(f);
}

export function stepFx(dt: number): void {
  for (const f of steps) f(dt);
  stepParticles(dt);
  hotRings.step(dt);
  dustRings.step(dt);
  flashes.step(dt);
  debris.step(dt);
  stepFlames();
}
