// Shared palettes, textures and contact clocks for the small number of high-detail field actors.
import { lerp, lerpAngle, TAU } from '@wc3dev/core';
import { type ModelLoader, modelLoader } from '@wc3dev/render';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import * as T from 'three/webgpu';
import { menuTurn } from '../app/engine-bridge.ts';
import { NO_DRAW } from '../app/env.ts';
import { FURNACE } from '../data/caldera.ts';
import type { CanyonModel } from '../data/canyon-lab.ts';
import {
  type FrontierSite,
  fieldModel,
  frontierSite,
  HIRES,
  type Hire,
  SITE_PARTS,
  WILDLIFE,
  type Wildlife,
} from '../data/frontier.ts';
import { SOLDIER } from '../data/units.ts';
import { ZT } from '../data/zombies.ts';
import { blobPush, hpPush } from '../fx/bars.ts';
import { padRig } from '../heroes/rig-pad.ts';
import { inView } from '../render/in-view.ts';
import { registerPortrait } from '../render/portrait-studio.ts';
import { renderer } from '../render/render.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { soldierRate } from '../units/stat-mods.ts';
import type { Soldier } from '../units/units.ts';
import { groundY } from '../world/heights.ts';
import { zHiddenByFog } from '../world/vision.ts';
import { Z, ZSTATE } from '../zombies/zombies.ts';
import { coarseTwins } from './canyon-lod.ts';
import { finishCanyon, pulseCanyon } from './canyon-surface.ts';
import { canyonUrl } from './files.ts';
import { FieldRig } from './view.ts';

type Role = Hire | Wildlife;
interface Pool {
  root: T.Group;
  clips: T.AnimationClip[];
  scale: number;
  stride: number;
  actors: FieldRig[];
  used: number;
}
const pools = new Map<Role, Pool>();
const scenery = new Map<string, T.Group>();
async function loadOne(files: ModelLoader, item: CanyonModel): Promise<void> {
  const key = item.model;
  const { scene: root, animations: clips } = await files.load(canyonUrl(key));
  finishCanyon(root, key);
  if ('actor' in item) {
    padRig(root);
    registerPortrait(key as Role, root, clips);
  }
  await coarseTwins(root, key);
  if ('actor' in item) {
    pools.set(key as Role, {
      root,
      clips,
      scale: item.scale,
      stride: item.actor.stride,
      actors: [new FieldRig(root, clips, item.scale)],
      used: 0,
    });
  } else {
    root.scale.setScalar(item.scale);
    root.rotation.y = item.yaw ?? -Math.PI / 2;
    scenery.set(key, root);
  }
}

function requireSite(needed: Set<string>, type: FrontierSite): void {
  needed.add(type);
  for (const [key] of SITE_PARTS[type]) needed.add(key);
  if (type === 'mercenary-hall') for (const key of HIRES) needed.add(key);
}
async function fetchField(needed: Set<string>): Promise<void> {
  const files = modelLoader(async () => renderer, menuTurn);
  const tasks = [...needed].map((key) => loadOne(files, fieldModel(key)));
  await Promise.all([...tasks, files.done()]);
}

/** Load only roles and compounds present on this map. A later match can need new
 * textures after the launcher's shared model loader has stopped its workers. */
export function loadField(): Promise<void> | null {
  if (NO_DRAW || import.meta.env.MODE === 'model-lab' || !LAYER.doc) return null;
  const needed = new Set<string>();
  for (const site of LAYER.doc.sites) {
    const type = frontierSite(site);
    if (type) requireSite(needed, type);
  }
  for (const camp of LAYER.doc.camps) if (camp.wild) needed.add(camp.wild);
  for (const key of pools.keys()) needed.delete(key);
  for (const key of scenery.keys()) needed.delete(key);
  return needed.size ? fetchField(needed) : null;
}

export function fieldBuilding(type: FrontierSite, x: number, y: number, z: number): T.Group {
  const group = new T.Group();
  group.position.set(x, y, z);
  const base = scenery.get(type);
  if (!base) return group;
  group.add(base.clone());
  for (const [key, dx, dz] of SITE_PARTS[type]) {
    const model = scenery.get(key)?.clone();
    if (!model) continue;
    model.position.set(dx, fieldModel(key).lift ?? 0, dz);
    model.name = key;
    group.add(model);
  }
  return group;
}

export function beginField(lag: number): void {
  if (!pools.size) return;
  pulseCanyon(G.time - lag);
  for (const pool of pools.values()) {
    for (let i = 0; i < pool.used; i++) pool.actors[i].root.visible = false;
    pool.used = 0;
  }
}
function next(pool: Pool): FieldRig {
  const i = pool.used++;
  pool.actors[i] ??= new FieldRig(clone(pool.root) as T.Group, pool.clips, pool.scale);
  return pool.actors[i];
}

/** `far`: beyond the crowd LOD radius, where a rig with a coarse body draws it. */
export function drawWild(kind: Wildlife, i: number, a: number, far: boolean): void {
  const pool = pools.get(kind);
  if (!pool || Z.state[i] === ZSTATE.dying || zHiddenByFog(i)) return;
  const x = lerp(Z.px[i], Z.x[i], a);
  const z = lerp(Z.pz[i], Z.z[i], a);
  if (!inView(x, z, 5)) return;
  const actor = next(pool);
  const y = groundY(x, z);
  actor.root.position.set(x, y, z);
  actor.root.rotation.y = lerpAngle(Z.pyaw[i], Z.yaw[i], a);
  const lag = (1 - a) / SIM_HZ;
  const def = ZT[Z.type[i]];
  const step = (lerp(Z.pph[i], Z.ph[i], a) * def.stride) / (TAU * pool.scale * pool.stride);
  actor.pose(Z.mode[i], step, Math.max(0, Z.mt[i] - lag) / def.atk, lag, null);
  actor.distant(far);
  blobPush(x, y, z, pool.scale * 0.24);
  hpPush(x, y + WILDLIFE[kind].height + 0.22, z, pool.scale * 0.54, Z.hp[i] / Z.mhp[i]);
}

export function drawHire(
  key: Hire,
  s: Soldier,
  x: number,
  y: number,
  z: number,
  a: number,
  lag: number,
  frozen: boolean,
): void {
  const pool = pools.get(key);
  if (!pool || !s.alive) return;
  const actor = next(pool);
  actor.root.position.set(x, y, z);
  actor.root.rotation.y = lerpAngle(s.pyaw, s.yaw, a);
  const step = (lerp(s.pph, s.ph, a) * SOLDIER.stride) / (TAU * pool.scale * pool.stride);
  const rate = soldierRate(s);
  const hit = FURNACE.contact + ((s.shotT > rate ? -s.cd : s.shotT) - lag) / rate;
  actor.pose(s.mode, step, Math.max(0, hit), lag, null, frozen);
}
