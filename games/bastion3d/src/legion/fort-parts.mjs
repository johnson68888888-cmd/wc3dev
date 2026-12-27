// Split the packed model once. Both detail levels use the same pivot and triangle test.

import { SHADOW_LAYER, worldGeometry } from '@wc3dev/render';
import { texture } from 'three/tsl';
import * as T from 'three/webgpu';
import { buildingGeometry } from '../buildings/building-lod.ts';
import { wornWall } from '../buildings/wall-damage.ts';
import { cutStone, ramp, surface } from './fort-motion.mjs';
export const mounts = {
  D02: { actual: [3, 1.05, 2.58], sockets: { grille: [0, 0.6966, 0.126] } },
  D03: {
    actual: [1.98, 1.98, 2.46],
    sockets: { pivot: [0.0198, 1.3899, -0.3663], nozzle: [-0.0099, 1.6334, 0.7682] },
  },
  D04: { actual: [1.998, 1.79, 3.03], sockets: { core: [0, 2.4694, 0] } },
  D05: { actual: [2.96, 3, 2.52], sockets: { axle: [-0.2368, 1.1214, 0.429], payload: [-0.0207, 2.2781, -1.317] } },
};
export const templates = new Map();
export function prepare(root, id, lod) {
  root.updateMatrixWorld(true);
  const mesh = root.getObjectByProperty('isMesh', true);
  const sizes = { position: 3, normal: 3, uv: 2 };
  if (mesh.geometry.attributes.color) sizes.color = 3;
  const geo = worldGeometry(mesh, sizes);
  mesh.geometry = geo;
  mesh.matrixAutoUpdate = true;
  mesh.position.set(0, 0, 0);
  mesh.scale.setScalar(1);
  mesh.quaternion.identity();
  mesh.castShadow = mesh.receiveShadow = true;

  const mat = mesh.material;
  mat.side = T.DoubleSide;
  mat.normalScale.multiplyScalar(0.84);
  mat.color.multiplyScalar(1.32);
  mat.metalness *= 0.76;
  mat.roughness *= 0.93;
  for (const tex of [mat.map, mat.normalMap, mat.metalnessMap]) if (tex) tex.anisotropy = 4;

  if (id === 'D01') {
    const bone = surface(mat);
    bone.colorNode = texture(mat.map).rgb.mul(mat.color);
    mesh.material = wornWall(bone);
  }
  root.clear();
  root.add(mesh);
  const parts = [
    { geo, full: geo.index, far: new T.BufferAttribute(lod.low, 1), shadow: new T.BufferAttribute(lod.shadow, 1) },
  ];
  const a = mounts[id];
  if (id === 'D02') gate(a, root, mesh, parts);
  if (id === 'D03') divide(mesh, parts, (_x, y) => y > 0.574 * a.actual[2], a.sockets.pivot).name = 'sting';
  if (id === 'D05') catapult(a, mesh, parts);
  if (id === 'D01') buildingGeometry(geo, lod);
  else for (const part of parts) addShadow(root, part);
  if (id === 'D04') {
    const gem = cutStone();
    gem.name = 'core';
    gem.position.set(...a.sockets.core);
    gem.scale.setScalar(a.actual[2] * 0.21);
    root.add(gem);
  }
  templates.set(id, root);
  return (geometry) => parts.find((p) => p.geo === geometry)?.far;
}

// Each reduced shadow follows its own hinge. Keep the source indices immutable for new instance pages.
const shade = new T.MeshBasicNodeMaterial({ side: T.DoubleSide });
function addShadow(root, part) {
  const surface = root.getObjectByProperty('geometry', part.geo);
  const geo = new T.BufferGeometry().setAttribute('position', part.geo.attributes.position).setIndex(part.shadow);
  const shadow = new T.Mesh(geo, shade);
  shadow.layers.set(SHADOW_LAYER);
  shadow.castShadow = true;
  surface.castShadow = false;
  surface.add(shadow);
}
export function divide(mesh, parts, select, pivot) {
  const part = parts.find((p) => p.geo === mesh.geometry);
  const geo = mesh.geometry;
  const position = geo.attributes.position;
  const inside = new Uint8Array(position.count);
  for (let i = 0; i < position.count; i++) inside[i] = +select(position.getX(i), position.getY(i), position.getZ(i));
  const moving = geo.clone();
  const split = { geo: moving };
  for (const name of ['full', 'far', 'shadow']) {
    const ix = part[name].array;
    const yes = [];
    const no = [];
    for (let k = 0; k < ix.length; k += 3) {
      const a = ix[k];
      const b = ix[k + 1];
      const c = ix[k + 2];
      (inside[a] + inside[b] + inside[c] >= 2 ? yes : no).push(a, b, c);
    }
    part[name] = new T.BufferAttribute(new Uint32Array(no), 1);
    split[name] = new T.BufferAttribute(new Uint32Array(yes), 1);
  }
  geo.setIndex(part.full);
  moving.setIndex(split.full);
  parts.push(split);
  moving.translate(-pivot[0], -pivot[1], -pivot[2]);
  moving.computeBoundingSphere();
  moving.computeBoundingBox();
  const obj = new T.Mesh(moving, mesh.material);
  obj.castShadow = obj.receiveShadow = true;
  obj.position.set(...pivot);
  mesh.parent.add(obj);
  return obj;
}

function gate(a, root, mesh, parts) {
  const [w, d, h] = a.actual;
  const bars = divide(
    mesh,
    parts,
    (x, y, z) => Math.abs(x) < 0.124 * w && y > 0.24 * h && y < 0.556 * h && z > 0.073 * d && z < 0.164 * d,
    a.sockets.grille,
  );
  const geo = bars.geometry.clone();
  const upper = new T.Mesh(geo, mesh.material);
  upper.castShadow = upper.receiveShadow = true;
  root.add(upper);
  const piece = { geo };
  const p = geo.attributes.position;
  const base = parts.at(-1);
  for (const k of ['full', 'far', 'shadow']) {
    const ix = base[k].array;
    const indices = [];
    for (let i = 0; i < ix.length; i += 3)
      if (p.getY(ix[i]) + p.getY(ix[i + 1]) + p.getY(ix[i + 2]) > h * 0.09 * 3)
        indices.push(ix[i], ix[i + 1], ix[i + 2]);
    piece[k] = new T.BufferAttribute(new Uint32Array(indices), 1);
  }
  parts.push(piece);
  geo.setIndex(piece.full);
  upper.scale.y = 1.57;

  bars.name = 'teeth';
  upper.name = 'upper';
}
function catapult(a, mesh, parts) {
  const [w, d, h] = a.actual;
  const stone = divide(
    mesh,
    parts,
    (x, y, z) =>
      (y > 0.788 * h && z < -0.424 * d && Math.abs(x / w - 0.01) < 0.082) ||
      (((x / w - 0.01) / 0.122) ** 2 + ((y / h - 0.901) / 0.123) ** 2 + ((z / d + 0.439) / 0.073) ** 2 < 1 &&
        !(z / d > -0.376 && y / h < 0.885 && x / w < 0.02) &&
        y / h > 0.789),
    a.sockets.payload,
  );
  const arm = divide(
    mesh,
    parts,
    (x, y, z) => {
      const X = x / w + 0.5;
      const Y = y / h;
      const Z = z / d + 0.5;
      const cord =
        X > 0.472 && X < 0.536 && Y > 0.39 && Y < 0.655 && Z < 0.62 && Math.abs(Y + 0.87 * Z - 0.958) < 0.056;
      return cord || (Y > 0.492 && Z < 0.651 && Math.abs(X - 0.5) < 0.23 && (Y > 0.577 || Math.abs(X - 0.417) < 0.054));
    },
    a.sockets.axle,
  );
  // Run the end of the cord through the axle instead of severing it under tension.
  const points = arm.geometry.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i) + arm.position.x;
    const y = points.getY(i) + arm.position.y;
    const z = points.getZ(i) + arm.position.z;
    const X = x / w + 0.5;
    const Y = y / h;
    const Z = z / d + 0.5;
    if (X > 0.478 && X < 0.536 && Y > 0.38 && Y < 0.55 && Z < 0.621 && Math.abs(Y + 0.87 * Z - 0.958) < 0.056) {
      points.setY(i, points.getY(i) + h * 0.053 * ramp(0.55, 0.39, Y));
      points.setZ(i, points.getZ(i) + d * 0.035 * ramp(0.55, 0.39, Y));
    }
  }

  arm.name = 'arm';
  stone.name = 'payload';
}
