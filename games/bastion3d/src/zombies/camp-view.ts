// Neutral landmarks share the instanced building pipeline. Only changed or newly visible camps need a new slot.
import { ModelInstances, type ModelSlot, SHADOW_LAYER } from '@wc3dev/render';
import { Matrix4 } from 'three/webgpu';
import { modelParts } from '../buildings/building-models.ts';
import { CAMP_LOOK } from '../data/view.ts';
import { inView } from '../render/in-view.ts';
import { scene } from '../render/render.ts';
import { G } from '../sim/game-state.ts';
import { groundY } from '../world/heights.ts';
import { CAMP_MODELS } from './camp-models.ts';

const variants = CAMP_MODELS.flatMap((m) => [m.lit, m.dark]);
const models = new ModelInstances(new Map(variants.map((v) => [v.key, modelParts(v.key, v.recipe)])), {
  capacity: CAMP_LOOK.capacity,
  shadowLayer: SHADOW_LAYER,
});
scene.add(models.group);

const matrix = new Matrix4();
const slots: (ModelSlot | undefined)[] = [];
const keys: string[] = [];
let camps = G.camps;

function drop(i: number): void {
  const slot = slots[i];
  if (slot !== undefined) models.remove(slot);
  slots[i] = undefined;
}

/** Anchors are immutable within a match. New games and loads replace G.camps even on the same map. */
export function campView(): void {
  if (camps !== G.camps) {
    for (let i = 0; i < slots.length; i++) drop(i);
    camps = G.camps;
  }
  for (let i = 0; i < camps.length; i++) {
    const c = camps[i];
    if (!inView(c.x, c.z, CAMP_LOOK.radius)) {
      if (slots[i] !== undefined) drop(i);
      continue;
    }
    const m = CAMP_MODELS[c.tier];
    const key = (c.left ? m.lit : m.dark).key;
    if (slots[i] !== undefined && keys[i] === key) continue;
    drop(i);
    keys[i] = key;
    const slot = models.add(key);
    slots[i] = slot;
    models.set(slot, matrix.makeTranslation(c.x, groundY(c.x, c.z), c.z));
  }
  models.update();
}
