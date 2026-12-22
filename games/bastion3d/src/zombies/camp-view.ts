// Neutral landmarks share the instanced building pipeline. Only changed or newly visible camps need a new slot.
import { ModelInstances, type ModelSlot, SHADOW_LAYER } from '@wc3dev/render';
import { Matrix4, Object3D } from 'three/webgpu';
import { CAMP_LOOK } from '../data/view.ts';
import { addFlame, type Flame, removeFlame } from '../fire/flames.ts';
import { inView } from '../render/in-view.ts';
import { scene } from '../render/render.ts';
import { G } from '../sim/game-state.ts';
import { groundY } from '../world/heights.ts';
import { CAMP_MODELS } from './camp-models.ts';
import { campLord } from './lord-camps.ts';

const variants = CAMP_MODELS.flatMap((m) => [m.lit, m.dark]);
const models = new ModelInstances(new Map(variants.map((v) => [v.key, v.parts])), {
  capacity: CAMP_LOOK.capacity,
  shadowLayer: SHADOW_LAYER,
});
scene.add(models.group);

const matrix = new Matrix4();
const slots: (ModelSlot | undefined)[] = [];
const keys: string[] = [];
const fires: (Flame | undefined)[] = [];
let camps = G.camps;

function drop(i: number): void {
  const slot = slots[i];
  if (slot !== undefined) models.remove(slot);
  slots[i] = undefined;
  const fire = fires[i];
  if (fire) removeFlame(fire);
  fires[i] = undefined;
}

function kindle(i: number, x: number, z: number): void {
  const f = CAMP_LOOK.flame;
  const at = new Object3D();
  at.position.set(x, groundY(x, z), z);
  const fire = addFlame(at, 0, f.y, f.z, f.s);
  fire.spread = f.spread;
  fires[i] = fire;
}

/** Puts up the live or cleared variant when camp i shows the other one or none. */
function place(i: number): void {
  const { x, z, left, tier } = camps[i];
  const m = CAMP_MODELS[tier];
  const key = (left ? m.lit : m.dark).key;
  if (slots[i] !== undefined && keys[i] === key) return;
  drop(i);
  keys[i] = key;
  const slot = models.add(key);
  slots[i] = slot;
  models.set(slot, matrix.makeTranslation(x, groundY(x, z), z));
  if (left && tier === CAMP_LOOK.flame.tier) kindle(i, x, z);
}

/** Anchors are immutable within a match. New games and loads replace G.camps even on the same map. */
export function campView(): void {
  if (camps !== G.camps) {
    for (let i = 0; i < slots.length; i++) drop(i);
    camps = G.camps;
  }
  for (let i = 0; i < camps.length; i++) {
    if (campLord(i) || camps[i].wild || camps[i].court) continue;
    if (inView(camps[i].x, camps[i].z, CAMP_LOOK.radius)) place(i);
    else if (slots[i] !== undefined) drop(i);
  }
  models.update();
}
