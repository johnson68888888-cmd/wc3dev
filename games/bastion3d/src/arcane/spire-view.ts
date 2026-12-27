// The player's own towers of the court on screen: one of each waits unseen from the start so that its shaders are
// ready, the fallen are used again, and each follows its building.
import { partSignal } from '@wc3dev/render';
import * as T from 'three/webgpu';
import { BLD, type Building } from '../buildings/buildings.ts';
import { riseFx, wearFx } from '../buildings/rise-fx.ts';
import { inspectable } from '../buildings/scout.ts';
import { SPIRE, type SpireId } from '../data/arcane-lab.ts';
import { type Flame, removeFlame } from '../fire/flames.ts';
import { inView } from '../render/in-view.ts';
import { Mechanisms } from '../render/mechanisms.ts';
import { scene } from '../render/render.ts';
import { CourtPiece } from './piece.ts';
import { spireFront, spireOf } from './spire-roll.ts';

interface Body {
  readonly b: Building;
  readonly piece: CourtPiece;
  flame?: Flame;
}
const spare = new Map<SpireId, CourtPiece[]>();
const copies = new Mechanisms<SpireId>();
const bodies = new Map<number, Body>();
function build(id: SpireId, template = false): CourtPiece {
  // The lance bends vertices in its own shader. Keep that one as an individual assembly.
  const piece = id === 'T05' ? new CourtPiece(id) : new CourtPiece(id, template ? partSignal : null);
  piece.root.visible = false;
  if (id === 'T05') scene.add(piece.root);
  else if (template) copies.prepare(id, piece.root);
  return piece;
}
export function prepareSpires(): void {
  for (const id of Object.keys(SPIRE) as SpireId[]) spare.set(id, [build(id, true)]);
}
function raise(b: Building, id: SpireId): Body {
  const piece = spare.get(id)?.pop() ?? build(id);
  piece.place(b.x, b.z, spireFront(b.x, b.z));
  piece.power.value = 0;
  const body = { b, piece };
  bodies.set(b.id, body);
  return body;
}
function drop(id: SpireId, body: Body): void {
  if (body.flame) removeFlame(body.flame);
  body.piece.root.visible = false;
  spare.get(id)?.push(body.piece);
  bodies.delete(body.b.id);
}
function follow(body: Body, t: number, dt: number, a: number): void {
  const { b, piece } = body;
  const { root } = piece;
  root.visible = inspectable(b) && inView(b.x, b.z, b.def.w + b.def.h);
  if (!root.visible) return;
  const { x: size } = root.scale;
  if (!b.done) {
    riseFx(b, root, dt, size);
    return;
  }
  root.scale.y = size;
  body.flame = wearFx(b, root, body.flame, dt);
  piece.drift(t);
  const s = spireOf(b);
  if (s) piece.follow(s, a);
}
/** `t`: the match's seconds; `a`: how far into the step. */
export function spireFrame(t: number, dt: number, a: number): void {
  if (!spare.size) return;
  for (const body of bodies.values())
    if (!body.b.alive || BLD[body.b.id] !== body.b) drop(body.piece.id as SpireId, body);
  for (const b of BLD) {
    if (!b.def.spire || !b.alive) continue;
    const { id } = b.def.spire;
    const body = bodies.get(b.id) ?? raise(b, id);
    follow(body, t, dt, a);
    copies.pose(id, body.piece.root, body.piece.power.value);
  }
  copies.finish();
}
/** The model by itself for the placement ghost, nothing before it is loaded. */
export function spireModel(id: SpireId): T.Object3D | undefined {
  const own = spare.get(id)?.[0] ?? [...bodies.values()].find((q) => q.piece.id === id)?.piece;
  if (!own) return;
  const g = new T.Group();
  const model = own.root.clone();
  model.position.set(0, 0, 0);
  model.rotation.set(0, 0, 0);
  model.scale.setScalar(SPIRE[id].size);
  model.visible = true;
  g.add(model);
  return g;
}
