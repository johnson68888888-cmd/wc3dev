// Assemble the old army and crowd rigs with their individually unwrapped foreground meshes.
// Rigid tools stay separate in the source and follow the original grips through every clip and camera level.
import { readFileSync as read } from 'node:fs';
import * as T from 'three';
import { deinterleaveGeometry, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { emit, geom, parse } from '../../../experiments/godot-siege/baker.mjs';
import { dressedMotion, secondary } from './carry.mjs';
import { clear } from './clearance.mjs';
import { finish } from './detail-paint.mjs';
import { step } from './footwork.mjs';
import { widen } from './legs.mjs';
import { inRow, poised } from './poise.mjs';
import { restPose } from './rest.mjs';
import { staffHand, staffPose, winding } from './scepter.mjs';
import { fitGrip } from './stock.mjs';
import { drape, train } from './trains.mjs';

const carry = JSON.parse(read('native/bastion/data/bake/holds.json'));
const swing = { 'ranger-unit': 1.5, guardsman: 1.5, sniper: 1.5, firebearer: 1.45, mortar: 1.25, priest: 1.3 };
const common = ['walker-a', 'walker-b', 'runner', 'fatty'];
export const dressed = [...Object.keys(swing), ...common, 'spitter', 'elite', 'bloat', 'breaker', 'witch'];
const file = (type, key) => `art/${type}/${key}/detail/source.glb`;

export const artillery = { 'hire-dwarf-gunner': 'rifle', 'hire-dwarf-mortar': 'cannon' };
export const barrelFile = (id) => file('props', id);

// Both dwarves use a rigid socket. Keep the butt and muzzle planes in its local space through recoil.
export async function fitBarrel(part, id) {
  const path = barrelFile(id);
  const {
    parts: [gun],
  } = await parse(read(path));
  if (part.parent.name !== 'Weapon' || part.isSkinnedMesh) throw Error('Unexpected barrel mounting for ' + id);
  const g = gun.geometry;
  g.applyMatrix4(gun.matrixWorld);
  g.rotateY(id === 'rifle' ? Math.PI : -Math.PI / 2);
  g.computeBoundingBox();
  part.geometry.computeBoundingBox();
  const socket = part.geometry.boundingBox;
  const size = socket.getSize(new T.Vector3()).divide(g.boundingBox.getSize(new T.Vector3()));
  const at = socket.getCenter(new T.Vector3()).sub(g.boundingBox.getCenter(new T.Vector3()).multiply(size));
  g.scale(...size.toArray());
  g.translate(...at.toArray());
  part.geometry = g;
  return path;
}

export function sources(key) {
  const equipment = (carry[key] ?? []).map((p) => file('props', p.id));
  return [file('units', key), ...new Set(equipment)];
}

// Extend the skeleton's weights onto the tool, never onto the hand on its other end.
export function rigid(g, index) {
  const n = g.attributes.position.count;
  const skin = new Uint16Array(4 * n);
  const weights = new Float32Array(4 * n);
  for (let i = 0; i < n; i++) {
    skin[4 * i] = index;
    weights[4 * i] = 1;
  }
  g.setAttribute('skinIndex', new T.BufferAttribute(skin, 4));
  g.setAttribute('skinWeight', new T.BufferAttribute(weights, 4));
}

function tile(g, slot, start = 0) {
  deinterleaveGeometry(g);
  g.deleteAttribute('tangent');
  const { uv } = g.attributes;
  for (let i = start; i < uv.count; i++) {
    const x = uv.getX(i);
    const y = uv.getY(i);
    uv.setXY(i, slot ? (2 + x) / 3 : (x * 2) / 3, slot ? (slot - 1 + y) / 2 : y);
  }
}

async function weapon(m, body, hold, slot) {
  const { id, socket, transform } = hold;
  const { bones } = body.skeleton;
  const joint = bones.findIndex((b) => b.name === socket);
  if (joint < 0) throw Error(`${id}: no grip ${socket}`);
  const {
    parts: [part],
  } = await parse(read(file('props', id)));
  const g = part.geometry;
  tile(g, slot);
  const place = new T.Matrix4().fromArray(transform).multiply(part.matrixWorld);
  g.applyMatrix4(place);
  if (place.determinant() < 0) {
    const ix = g.index.array;
    for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 2]] = [ix[i + 2], ix[i]];
  }
  if (id === 'scepter') winding(g);
  fitGrip(m, body, g, id, joint);
  rigid(g, secondary(m, body, id, joint));
  return g;
}

export async function soldier(key) {
  const files = sources(key);
  const m = await parse(read(files[0]));
  if (swing[key]) widen(m, { swing: swing[key], apart: 0.13 });
  const part = m.parts[0];
  const shapes = [part.geometry];
  deinterleaveGeometry(part.geometry);
  if (carry[key]) tile(part.geometry, 0);
  if (key === 'priest') {
    const start = part.geometry.attributes.uv.count;
    m.openStaff = staffHand(part);
    tile(part.geometry, 2, start);
  }
  m.supportCount = part.geometry.attributes.position.count;
  if (carry[key]) {
    for (const hold of carry[key]) {
      const slot = files.indexOf(file('props', hold.id));
      shapes.push(await weapon(m, part, hold, slot));
    }
  }
  m.train = train(key, part);
  if (shapes.length > 1) part.geometry = mergeGeometries(shapes);
  m.rest = restPose(key, part, m.supportCount);
  return { m, part, shapes, files };
}

export function maps(key, files, dst, size) {
  geom[key].skin = { finish: [1, 0, 0.32, 0.92], relief: true };
  geom[key].detail = true;
  finish(files, dst + key, size);
}

export async function troop(key, dst) {
  const { m, part, files } = await soldier(key);
  m.owner = key;
  const show = poised(m, inRow(['Walk', 'Attack', 'Die', 'Idle'], 20), (cb, bare) =>
    dressedMotion(m, bare ? cb : clear(key, m, step(key, m, cb))),
  );
  emit(key, part, null, 80, (cb) => show(drape(m, staffPose(m, cb))));
  maps(key, files, dst, swing[key] ? 2048 : 1536);
}
