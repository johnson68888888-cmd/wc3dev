// Shared palettes, textures and contact clocks for the small number of high-detail field actors.
import { lerp, lerpAngle, TAU } from '@wc3dev/core';
import { type ModelLoader, modelLoader } from '@wc3dev/render';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import * as T from 'three/webgpu';
import { NO_DRAW } from '../app/env.ts';
import { PREFS } from '../app/prefs.ts';
import { arcaneHall, clearArcaneHalls, loadCourtHouse, needsArcane } from '../arcane/match-view.ts';
import { watchCalamities } from '../calamity/match-view.ts';
import { isArcaneSite } from '../data/arcane-wild.ts';
import type { CanyonModel } from '../data/canyon-lab.ts';
import { isCourtSite } from '../data/court-wild.ts';
import {
  type FieldHire,
  type FrontierSite,
  fieldModel,
  frontierSite,
  HOUSE_SIZE,
  RECRUITS,
  SITE_PARTS,
  WILDLIFE,
  type Wildlife,
  woodlandModel,
} from '../data/frontier.ts';
import { type HallSite, isHallSite } from '../data/hall-posts.ts';
import { STAG } from '../data/lords.ts';
import type { MapLayer } from '../data/map-layer.ts';
import { MINISTRY } from '../data/priest.ts';
import { bodyScale } from '../data/unit-boost.ts';
import { SOLDIER } from '../data/units.ts';
import { SOLDIER_LOOK } from '../data/view-units.ts';
import { ZT } from '../data/zombies.ts';
import { blobPush, hpPush } from '../fx/bars.ts';
import { padRig } from '../heroes/rig-pad.ts';
import { livenIdle } from '../render/idle-sway.ts';
import { inView } from '../render/in-view.ts';
import { registerPortrait } from '../render/portrait-studio.ts';
import { renderer } from '../render/render.ts';
import { textureTurn } from '../render/texture-queue.ts';
import { texturesLater } from '../render/textures-later.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { clearSkyHalls, loadForge, needsForge, skyHall } from '../sky/match-view.ts';
import { forestLod, forestUrl } from '../thornwood/files.ts';
import { WoodlandLights } from '../thornwood/woodland-lights.ts';
import { clearCourtHalls, courtHall, loadCourt, needsCourt } from '../tide/match-view.ts';
import type { Soldier } from '../units/units.ts';
import { groundY } from '../world/heights.ts';
import { zHiddenByFog } from '../world/vision.ts';
import { Z, ZSTATE } from '../zombies/zombies.ts';
import { coarseTwins } from './canyon-lod.ts';
import { finishCanyon, pulseCanyon } from './canyon-surface.ts';
import { canyonUrl } from './files.ts';
import { hirePhase } from './hire-clock.ts';
import { type Formation, formationFor } from './hire-formation.ts';
import { heroLayout } from './rig-layout.ts';
import { drawGiant, FieldRig } from './view.ts';

type Role = FieldHire | Wildlife;
interface Pool {
  key: string;
  root: T.Group;
  clips: T.AnimationClip[];
  scale: number;
  stride: number;
  actors: FieldRig[];
  formation?: Formation;
  used: number;
}
const pools = new Map<Role, Pool>();
const lights = new WeakMap<FieldRig, WoodlandLights>();
const works = new Map<string, WoodlandLights>();
const scenery = new Map<string, T.Group>();
function mountYak(root: T.Group, clips: T.AnimationClip[], scale: number): void {
  root.scale.setScalar(scale);
  const mixer = new T.AnimationMixer(root);
  const idle = T.AnimationClip.findByName(clips, 'Idle');
  if (!idle) throw Error('Missing caravan idle');
  mixer.clipAction(idle).play();
  caravan = { root, mixer };
}
async function loadOne(files: ModelLoader, item: CanyonModel): Promise<void> {
  const key = item.model;
  const wood = woodlandModel(key);
  const { scene, animations: clips } = await files.load(wood ? forestUrl(key) : canyonUrl(key));
  const root = wood && 'actor' in item ? new T.Group() : scene;
  if (root !== scene) {
    scene.rotation.y = -Math.PI / 2;
    root.add(scene);
  }
  finishCanyon(root, key);
  if ('actor' in item) {
    padRig(root);
    heroLayout(root);
    livenIdle(clips);
    if (!item.actor.pacific) registerPortrait(key as Role, root, clips);
  }
  await coarseTwins(root, key, wood ? forestLod(key) : undefined);
  if (key === 'caravan-yak') return mountYak(root, clips, item.scale);
  if ('actor' in item) {
    const pool: Pool = {
      root,
      clips,
      scale: item.scale,
      stride: item.actor.stride,
      formation: await formationFor(key, root, clips),
      actors: [],
      key,
      used: 0,
    };
    pools.set(key as Role, pool);
    next(pool);
  } else {
    root.scale.setScalar(item.scale);
    root.rotation.y = item.yaw ?? -Math.PI / 2;
    if (wood) works.set(key, new WoodlandLights(root, key));
    scenery.set(key, root);
  }
}

function requireSite(needed: Set<string>, type: FrontierSite): void {
  needed.add(type);
  for (const [key] of SITE_PARTS[type]) needed.add(key);
  for (const key of RECRUITS[type] ?? []) needed.add(key);
}
async function fetchField(needed: Set<string>): Promise<void> {
  const files = modelLoader(async () => renderer, textureTurn);
  const tasks = [...needed].map((key) => loadOne(files, fieldModel(key)));
  texturesLater(files.done());
  await Promise.all(tasks);
}

/** Load only roles and compounds present on this map. A later match can need new
 * textures after the launcher's shared model loader has stopped its workers. */
export function loadField(): Promise<void> | null {
  watchCalamities();
  if (NO_DRAW || import.meta.env.MODE === 'model-lab' || !LAYER.doc) return null;
  const needed = fieldNeeds(LAYER.doc);
  const field = needed.size ? fetchField(needed) : null;
  const [court, forge, arcane] = [needsCourt(), needsForge(), needsArcane()];
  if (!court && !forge && !arcane) return field;
  return Promise.all([field, court && loadCourt(), forge && loadForge(), arcane && loadCourtHouse()]).then(() => {});
}
function fieldNeeds(doc: MapLayer): Set<string> {
  const needed = new Set<string>();
  for (const site of doc.sites) {
    const type = frontierSite(site);
    if (type && !isHallSite(type)) requireSite(needed, type);
  }
  for (const camp of doc.camps) {
    if (camp.wild) needed.add(camp.wild);
    if (camp.id === STAG) needed.add('tomb-oak');
  }
  if (caravan) needed.delete('caravan-yak');
  for (const key of pools.keys()) needed.delete(key);
  for (const key of scenery.keys()) needed.delete(key);
  return needed;
}

/** Drop indices even if the next map has no hall of that house. The models stay cached for reuse. */
export function clearFieldHalls(): void {
  clearCourtHalls();
  clearArcaneHalls();
  clearSkyHalls();
}

function hall(site: number, type: HallSite, x: number, z: number, yaw: number): T.Group | undefined {
  if (isCourtSite(type)) return courtHall(site, type, x, z, yaw);
  return isArcaneSite(type) ? arcaneHall(site, type, x, z, yaw) : skyHall(site, type, x, z, yaw);
}
export function fieldBuilding(site: number, type: FrontierSite, x: number, y: number, z: number, yaw: number): T.Group {
  if (isHallSite(type)) return hall(site, type, x, z, yaw) ?? new T.Group();
  const group = new T.Group();
  const k = HOUSE_SIZE[type] ?? 1;
  group.position.set(x, y, z);
  group.rotation.y = yaw;
  group.scale.setScalar(k);
  const base = scenery.get(type);
  if (!base) return group;
  group.add(woodlandModel(type) ? base : base.clone());
  for (const [key, dx, dz] of SITE_PARTS[type]) {
    const model = key === 'caravan-yak' ? caravan?.root : scenery.get(key)?.clone();
    if (!model) continue;
    // the mine's own gear grows with it; what others left lying about keeps its size
    if (type !== 'iron-mine') model.scale.setScalar(fieldModel(key).scale / k);
    model.position.set(dx / k, fieldModel(key).lift ?? 0, dz / k);
    model.userData.home = dz / k;
    model.name = key;
    group.add(model);
  }
  return group;
}

export function beginField(lag: number): void {
  if (!pools.size) return;
  pulseCanyon(G.time - lag);
  if (caravan?.root.parent?.visible) caravan.mixer.setTime(G.time - lag);
  for (const effect of works.values()) effect.update(G.time - lag, -1);
  for (const pool of pools.values()) {
    for (let i = 0; i < pool.used; i++) pool.actors[i].root.visible = false;
    pool.used = 0;
  }
}
let caravan: { root: T.Group; mixer: T.AnimationMixer } | undefined;
function next(pool: Pool): FieldRig {
  const i = pool.used++;
  if (!pool.actors[i]) {
    const root = clone(pool.root) as T.Group;
    const actor = new FieldRig(root, pool.clips, pool.scale);
    pool.actors[i] = actor;
    if (woodlandModel(pool.key)) lights.set(actor, new WoodlandLights(root, pool.key));
  }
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
  const phase = Math.max(0, Z.mt[i] - lag) / def.rate;
  actor.pose(Z.mode[i], step, phase, lag, null);
  lights.get(actor)?.update(G.time - lag, Z.mode[i] === ANIM.attack ? phase % 1 : -1);
  actor.distant(far);
  blobPush(x, y, z, pool.scale * 0.24);
  hpPush(x, y + WILDLIFE[kind].height + 0.22, z, pool.scale * 0.54, Z.hp[i] / Z.mhp[i]);
}

export function drawHire(
  key: FieldHire | 'tomb-oak',
  s: Soldier,
  x: number,
  y: number,
  z: number,
  a: number,
  lag: number,
  frozen: boolean,
  walk = 0,
  attack = 0,
  stopped = 0,
): void {
  const pool = pools.get(key);
  if (!pool || !s.alive) return;
  const yaw = lerpAngle(s.pyaw, s.yaw, a);
  const scale = pool.scale * bodyScale(s.def);
  const step = (lerp(s.pph, s.ph, a) * SOLDIER.stride) / (TAU * pool.scale * pool.stride);
  if (pool.formation && pool.used >= SOLDIER_LOOK.solo && pool.formation.body.n < pool.formation.body.max) {
    const t = frozen ? stopped : Math.max(0, G.time - lag);
    pool.formation.add(x, y, z, yaw, scale, t, step, hirePhase(s, lag, attack > 0), walk, attack);
    return;
  }
  const actor = next(pool);
  actor.root.position.set(x, y, z);
  actor.root.rotation.y = yaw;
  actor.root.scale.setScalar(scale);
  const age = G.time - lag + MINISTRY.interval - s.healReady;
  const heal = key === 'ivory-priestess' && s.healReady > 0 && age >= 0 && age < 0.75 && s.shotT - lag > age;
  const phase = heal ? 0.26 + age * 0.96 : hirePhase(s, lag);
  const mode = heal ? ANIM.attack : s.mode;
  actor.pose(mode, step, phase, lag, null, frozen);
  lights.get(actor)?.update(G.time - lag, mode === ANIM.attack ? phase : -1);
}

/** The stag draws with the field effects. The tree guard borrows a second rig from the wildlife pool. */
export function drawPact(
  s: Soldier,
  x: number,
  y: number,
  z: number,
  a: number,
  lag: number,
  frozen: boolean,
): boolean {
  if (s.def.key === STAG) return s.alive && inView(x, z, 14);
  if (s.def.key === 'tomb-oak') {
    if (!s.alive || !inView(x, z, 8)) return false;
    drawHire('tomb-oak', s, x, y, z, a, lag, frozen);
    blobPush(x, y, z, 1.2);
    if (PREFS.hpBars === 'always' || (PREFS.hpBars !== 'hero' && s.hp < s.def.hp))
      hpPush(x, y + s.def.sc + 0.25, z, 2.5, s.hp / s.def.hp);
    return true;
  }
  return drawGiant(s, x, y, z, a, lag, frozen);
}
