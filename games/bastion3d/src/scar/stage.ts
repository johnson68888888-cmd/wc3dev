// Shared stage of the boss blows: three kinds of broken ground, one set of air pools, stone and bone. Casts push their
// pieces during the frame; `flushScars` uploads them once. Meshes exist from load, so the warm-up compiles them.
import { attribute, uniform } from 'three/tsl';
import { SCAR_CAP, SOILS } from '../data/scars.ts';
import { faceCamera } from '../fx/cards.ts';
import { onFxStep } from '../fx/fx.ts';
import { HotRock } from '../fx/hot-rock.ts';
import { scene } from '../render/render.ts';
import { Bones } from './bones.ts';
import { scarPools, seep } from './ink.ts';
import { Soil } from './soil.ts';

const time = uniform(0);
export const SOIL = {
  bile: new Soil(SOILS.bile, time),
  barren: new Soil(SOILS.barren, time),
  gore: new Soil(SOILS.gore, time),
};
export const AIRBORNE = scarPools(time);
export const bones = new Bones();
export const stones = new HotRock({
  max: SCAR_CAP.rock,
  shade: 1.7,
  tinted: true,
  glow: (k) => seep(attribute<'vec3'>('aTint', 'vec3'), k),
});

const grounds = Object.values(SOIL);
const pools = [...Object.values(AIRBORNE), bones, stones];
for (const g of grounds) scene.add(g.mesh);
for (const p of pools) scene.add(p.mesh);

let passed = 0;
onFxStep((dt) => {
  time.value += dt;
  passed += dt;
  faceCamera();
});

/** After everything that draws this frame, before the render. */
export function flushScars(): void {
  for (const g of grounds) g.flush(passed);
  for (const p of pools) p.end();
  passed = 0;
}

export function clearScars(): void {
  for (const g of grounds) g.clear();
  for (const p of pools) p.end();
}
