// The player's own machines on screen: one of each model waits from the start so that its shaders are ready, bodies of
// the fallen are used again, and each follows its building: rising while it is built, dark under a sign when its
// current is gone.
import * as T from 'three/webgpu';
import { BLD, type Building } from '../buildings/buildings.ts';
import { inspectable } from '../buildings/scout.ts';
import { BLD_RULES } from '../data/building-rules.ts';
import type { MechDef } from '../data/def-shape.ts';
import { MECH_TABLE, WARD } from '../data/sky-grid.ts';
import { SUPPLY, type Supply } from '../data/sky-lab.ts';
import { FORGE_SIZE } from '../data/sky-units.ts';
import { isTower } from '../data/sky-war.ts';
import { BUILDING_FX } from '../data/view.ts';
import { addFlame, type Flame, removeFlame } from '../fire/flames.ts';
import { fxDust, fxSparks, R } from '../fx/particles.ts';
import { inView } from '../render/in-view.ts';
import { scene } from '../render/render.ts';
import { hasSky, skyModel } from './files.ts';
import { WORKS, type Works, worksOf } from './grid.ts';
import { Machine } from './machine.ts';
import { mendable } from './plants.ts';
import { TOWERS } from './roster.ts';
import { Dome } from './shield.ts';
import { poseTower } from './tower-gear.ts';
import { Plant } from './works.ts';

type Id = MechDef['id'];
interface Body {
  readonly b: Building;
  readonly m: Machine;
  readonly plant?: Plant;
  readonly sign: T.Sprite;
  flame?: Flame;
}
export const MECH_MODELS: readonly Id[] = Object.values(MECH_TABLE).map((d) => d.mech.id);
const spare = new Map<Id, Machine[]>();
const bodies = new Map<number, Body>();
const domes = new T.Group();
const shields: Dome[] = [];

/** A bolt struck through: red for a shortage, pale for one switched off. */
function sign(color: string): T.SpriteMaterial {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const p = c.getContext('2d') as CanvasRenderingContext2D;
  p.lineJoin = 'round';
  for (const [width, ink] of [
    [9, '#120d0a'],
    [3.5, color],
  ] as const) {
    p.lineWidth = width;
    p.strokeStyle = ink;
    p.stroke(new Path2D('M36 6 L18 35 H31 L27 58 L47 27 H33 Z M10 12 L54 54'));
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  return new T.SpriteMaterial({ map, depthTest: false, depthWrite: false, transparent: true, fog: false });
}
let signs: { cut: T.SpriteMaterial; off: T.SpriteMaterial } | undefined;

/** One of every machine stands unseen in the scene before the map opens. */
export function prepareMechs(): void {
  signs = { cut: sign('#ff5a3c'), off: sign('#b9bdc6') };
  for (const id of MECH_MODELS) give(id, build(id));
  for (let k = 0; k < (MECH_TABLE['aegis-spire'].mech.cap ?? 1); k++) {
    const d = new Dome();
    shields.push(d);
    domes.add(d.mesh);
  }
  scene.add(domes);
}
function build(id: Id): Machine {
  const m = new Machine(id);
  scene.add(m.root);
  return m;
}
function give(id: Id, m: Machine): void {
  m.root.visible = false;
  spare.set(id, [...(spare.get(id) ?? []), m]);
}
function raise(b: Building, id: Id): Body {
  const m = spare.get(id)?.pop() ?? build(id);
  m.place(b.x, b.z, 0);
  m.glow.value = m.charge = 0;
  const mark = new T.Sprite(signs?.cut);
  mark.position.set(b.x, m.root.position.y + b.def.h + 1.3, b.z);
  mark.scale.setScalar(1.7);
  mark.renderOrder = 9;
  scene.add(mark);
  const body = { b, m, plant: isTower(id) ? undefined : new Plant(m), sign: mark };
  if (body.plant) body.plant.power = 0;
  bodies.set(b.id, body);
  return body;
}
function drop(body: Body): void {
  if (body.flame) removeFlame(body.flame);
  scene.remove(body.sign);
  bodies.delete(body.b.id);
  give(body.b.def.mech?.id as Id, body.m);
}
const supplyOf = (w: Works | undefined): Supply => (!w?.run ? 'off' : w.rush > 0 ? 'over' : 'on');

function rise(body: Body, dt: number): void {
  const { b, m } = body;
  m.root.scale.y = Math.max(0.02, b.prog);
  m.glow.value = 0;
  const d = BUILDING_FX.siteDust;
  if (R() >= dt * d.rate) return;
  const [x, z] = [b.x + (R() - 0.5) * b.def.w, b.z + (R() - 0.5) * (b.def.depth ?? b.def.w)];
  fxDust(x, z, 1, d.spd, d.size);
  fxSparks(x, m.root.position.y + b.def.h * b.prog, z, 4, 3);
}
/** Flames on a wreck, sparks of the hammers. */
function wear(body: Body, dt: number): void {
  const { b, m } = body;
  const hurt = b.hp < b.mhp * BLD_RULES.ignite;
  if (hurt && !body.flame) body.flame = addFlame(m.root, 0, b.def.h * 0.6, 0, 0.5 + b.def.w * 0.08);
  else if (!hurt && body.flame) {
    removeFlame(body.flame);
    body.flame = undefined;
  }
  const s = BUILDING_FX.repairSparks;
  if (b.rep <= 0 || R() >= dt * s.rate) return;
  const a = b.def.w * s.area;
  fxSparks(b.x + (R() - 0.5) * a, m.root.position.y + b.def.h * R(), b.z + (R() - 0.5) * a, s.n, s.spd);
}
function light(m: Machine, supply: Supply, dt: number): void {
  m.glow.value += (SUPPLY[supply].glow * (1 + m.charge * 1.8) - m.glow.value) * Math.min(1, dt * 5);
}
/** Draws it as it stands; returns the plant whose effects are to be shown. */
function follow(body: Body, dt: number): Plant | undefined {
  const { b, m, plant, sign: mark } = body;
  m.root.visible = inspectable(b) && inView(b.x, b.z, b.def.w + b.def.h);
  mark.visible = false;
  if (!m.root.visible) return;
  if (!b.done) {
    rise(body, dt);
    return;
  }
  m.root.scale.y = 1;
  wear(body, dt);
  const w = worksOf(b);
  mark.visible = !!w && !w.run;
  if (w?.off) mark.material = signs?.off ?? mark.material;
  else mark.material = signs?.cut ?? mark.material;
  const gun = plant ? undefined : TOWERS.find((t) => t.own === b.id);
  if (gun) poseTower(m, gun, 0, dt);
  light(m, gun?.supply ?? supplyOf(w), dt);
  if (!plant) return;
  plant.supply = supplyOf(w);
  plant.idle = m.id === 'P03' && !mendable(b);
  plant.shield = m.id === 'P06' && !!w && w.rose > 0.9 && w.gone <= 0;
  return plant;
}
/** The plants near the camera, every machine posed for this picture. */
export function mechFrame(dt: number): Plant[] {
  for (const body of bodies.values()) if (!body.b.alive || BLD[body.b.id] !== body.b) drop(body);
  const seen: Plant[] = [];
  if (!signs) return seen;
  for (const b of BLD) {
    if (!b.def.mech || !b.alive) continue;
    const plant = follow(bodies.get(b.id) ?? raise(b, b.def.mech.id), dt);
    if (plant) seen.push(plant);
  }
  drawShields();
  return seen;
}
function drawShields(): void {
  const up = WORKS.filter((w) => BLD[w.id].def.mech?.id === 'P06');
  for (const [k, d] of shields.entries()) {
    const w = up[k];
    if (!w) d.mesh.visible = false;
    else d.mirror(BLD[w.id].x, BLD[w.id].z, w.rose, w.left / WARD.bears, w.gone > 0 ? WARD.down - w.gone : -1);
  }
}
/** The model by itself, facing as it will stand, for the placement ghost. */
export function mechModel(id: Id): T.Object3D | undefined {
  if (!hasSky(id)) return;
  const g = new T.Group();
  const model = skyModel(id).scene.clone();
  model.rotation.y = -Math.PI / 2;
  model.scale.setScalar(FORGE_SIZE);
  g.add(model);
  return g;
}
