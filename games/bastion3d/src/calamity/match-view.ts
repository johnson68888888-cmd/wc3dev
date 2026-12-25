// The calamities in a running match. Their files are fetched in the background once a match may need them: when the
// emperor who holds the seal is awake, when hell nears its last wave, or when the seal is already broken. A match that
// comes to none of these never asks for them.
import { LATE, markLate } from '@wc3dev/render';
import { InstancedMesh, Mesh, type Object3D } from 'three/webgpu';
import { nextFrame } from '../app/engine-bridge.ts';
import { NO_DRAW } from '../app/env.ts';
import sfxUrl from '../assets/sfx/sfx-calamity.mp3?url';
import { SFX_CALAMITY } from '../assets/sfx/sfx-calamity.ts';
import { keepAtlas } from '../audio/sound.ts';
import { inHell } from '../boss/hell.ts';
import { BLD } from '../buildings/buildings.ts';
import { FETCH_AT } from '../data/calamity-war.ts';
import { isForm } from '../data/sky-boss.ts';
import { inView } from '../render/in-view.ts';
import { scene } from '../render/render.ts';
import { G } from '../sim/game-state.ts';
import type { Emperor } from '../sky/emperor.ts';
import { FIGHTERS } from '../sky/roster.ts';
import { addGuestView } from '../units/guest-view.ts';
import { inSight } from '../world/vision.ts';
import { loadCalamities } from './files.ts';
import { SIGHT } from './sight.ts';
import { CalamityView } from './view.ts';

/** Scales in use at a time: three of the creatures, one for wide moves, one for small nests, one that grows. */
const SCALES = 6;
/** Everything is drawn once, deep under the ground, so that its shaders are there when it is needed: until nothing
 *  has waited for its turn during this many frames. */
const WARM = 60;
const DEEP = -900;

const kit: { on: boolean; loading: boolean; view?: CalamityView; warm: number; waited: number } = {
  on: false,
  loading: false,
  warm: 0,
  waited: 0,
};
const wakes = (): boolean => FIGHTERS.some((f) => f.key > 0 && isForm(f.id) && !(f as Emperor).asleep);
const needed = (): boolean => G.unsealed.freed > 0 || (inHell() && G.wave >= FETCH_AT) || wakes();

/** What was changed to have it drawn once. */
const hidden: { o: Object3D; visible: boolean; culled: boolean; count: number }[] = [];
function warmUp(view: CalamityView): void {
  view.group.traverse((o) => {
    const count = o instanceof InstancedMesh ? o.count : 0;
    hidden.push({ o, visible: o.visible, culled: o.frustumCulled, count });
    o.visible = true;
    o.frustumCulled = false;
    if (o instanceof InstancedMesh) o.count = Math.max(1, count);
  });
  view.group.position.y = DEEP;
  kit.warm = WARM;
}
function cool(view: CalamityView): void {
  for (const { o, visible, culled, count } of hidden) {
    o.visible = visible;
    o.frustumCulled = culled;
    if (o instanceof InstancedMesh) o.count = count;
  }
  hidden.length = 0;
  view.group.position.y = 0;
}
/** What the renderer would work out for every body in the first frame they are all in. */
async function measure(view: CalamityView): Promise<void> {
  for (const part of view.group.children) {
    part.traverse((o) => {
      if (o instanceof Mesh && !o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    });
    await nextFrame();
  }
}
async function load(): Promise<void> {
  kit.loading = true;
  await loadCalamities();
  void keepAtlas(sfxUrl, SFX_CALAMITY);
  const view = new CalamityView();
  for (const _ of view.grow(SCALES)) await nextFrame();
  await measure(view);
  markLate(view.group);
  scene.add(view.group);
  warmUp(view);
  kit.view = view;
}
function frame(gdt: number, a: number): void {
  const { view } = kit;
  if (!view) {
    if (!kit.loading && needed()) void load();
    return;
  }
  if (kit.warm > 0) {
    kit.warm = LATE.waited === kit.waited ? kit.warm - 1 : WARM;
    kit.waited = LATE.waited;
    if (!kit.warm) cool(view);
    return;
  }
  view.frame(gdt, a);
}
/** From now on every match asks for them when it comes to that. */
export function watchCalamities(): void {
  if (kit.on || NO_DRAW || import.meta.env.MODE === 'model-lab') return;
  kit.on = true;
  SIGHT.sees = (x, z, r) => inSight(x, z) && inView(x, z, r);
  SIGHT.knows = (site) => site === undefined || !!BLD[site]?.seen;
  addGuestView(frame);
}
