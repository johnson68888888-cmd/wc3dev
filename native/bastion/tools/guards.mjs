// Bake a shared pose stream for each actor and its separate weapon meshes. Clip boundaries match the native army.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync as read, readdirSync } from 'node:fs';
import * as T from 'three';
import { emit, geom, getModel, sample, texture } from '../../../experiments/godot-siege/baker.mjs';
import { CAST_CLIPS, castClips } from '../../../games/bastion3d/src/thornwood/cast-clips.ts';

import { sockets } from './sockets.mjs';

const dir = 'games/bastion3d/src/assets/';
function paint(id, key) {
  const [folder, name] = id.split('/');
  let file = `${id}/baseColor.jpeg`;
  if (folder === 'legion') file = `${id}/color.jpeg`;
  if (['thornwood', 'canyon'].includes(folder)) {
    const path = `units/${name}/`;
    file = path + readdirSync(`art/${path}`).find((f) => /color.*-1\./i.test(f));
  }
  if (!existsSync(`art/${file}`)) file = file.replace('.jpeg', '.png');
  texture(file, key, 768);
}
// The ogre's separate ironbound club uses vertex colour. Preserve its wood and iron bands in the texture shader.
function palette(g, key, dst, url, index) {
  let c = g.attributes.color;
  if (!c) {
    const bytes = read(`${dir + url}.glb`);
    const meta = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)));
    const prim = meta.meshes.flatMap((m) => m.primitives)[index];
    const rgb = meta.materials[prim.material].pbrMetallicRoughness.baseColorFactor;
    c = new T.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3);
    for (let i = 0; i < c.count; i++) c.setXYZ(i, ...rgb);
  }
  const uv = new Float32Array(c.count * 2);
  const size = 2 ** Math.ceil(Math.log2(Math.sqrt(c.count)));
  const cloth = Buffer.alloc(size * size * 3);
  const swatch = new Map();
  for (let i = 0; i < c.count; i++) {
    const col = new T.Color(c.getX(i), c.getY(i), c.getZ(i)).getHex();
    if (!swatch.has(col)) swatch.set(col, swatch.size);
    const j = swatch.get(col);
    uv[i * 2] = ((j % size) + 0.5) / size;
    uv[i * 2 + 1] = (Math.floor(j / size) + 0.5) / size;
    cloth.writeUIntBE(col, j * 3, 3);
  }
  g.setAttribute('uv', new T.BufferAttribute(uv, 2));
  execFileSync(
    'ffmpeg',
    [
      '-loglevel',
      'error',
      '-y',
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgb24',
      '-s',
      `${size}x${size}`,
      '-i',
      'pipe:0',
      '-frames:v',
      '1',
      `${dst + key}.png`,
    ],
    { input: cloth, windowsHide: true },
  );
}
function mountWeapon(model, child, p) {
  const socket = model.scene.getObjectByName(p.bone);
  if (!socket) throw Error(`Missing grip ${p.bone}`);
  const grip = new T.Group();
  grip.position.fromArray(p.at);
  if (p.along && p.strike) {
    const up = new T.Vector3(...p.along).normalize();
    const front = new T.Vector3(...p.strike);
    front.addScaledVector(up, -front.dot(up)).normalize();
    const right = up.clone().cross(front);
    grip.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(right, up, front));
  }
  grip.add(child.scene);
  socket.add(grip);
}
function bake(key, part, url, m) {
  const file = `${dir + url}.lod`;
  const low = existsSync(file) ? read(file) : null;
  const skills = m.special ?? [];
  const cycle = ['Walk', 'Attack', 'Death', 'Idle', ...skills];
  const death = m.animations.some((a) => a.name === 'Death');
  const anchors = [];
  const extra = new T.Group();
  extra.add(m.scene);
  emit(key, part, low, cycle.length * 20, (cb) =>
    sample(m, cycle, 20, (i) => {
      if (!death) {
        const a = i >= 40 && i < 60 ? Math.min(1, (i - 40) / 13) : 0;
        extra.rotation.x = -Math.PI * 0.49 * a * a;
        extra.updateMatrixWorld(true);
      }
      if (m.anchors) anchors.push(m.anchors.map((f) => f()));
      cb(i);
    }),
  );
  if (anchors.length) geom[key].anchors = anchors;
  extra.remove(m.scene);
  m.scene.updateMatrixWorld(true);
  if (geom[key].rows * cycle.length * 40 > 16384) throw Error(`Oversize actor atlas ${key}`);
}
async function rig(u, dst) {
  const m = await getModel(u.url);
  if (u.id === 'caldera') {
    m.special = ['Fissure', 'Barrage', 'Eruption'];
    u.wild = 1;
  }
  if (u.id === 'crown-stag') {
    m.animations.push(...castClips(m.animations));
    m.special = CAST_CLIPS;
    u.wild = 2;
  }
  if (u.tall) {
    const height = m.scene.getObjectByName('actor')?.userData.rigHeight ?? m.scene.userData.rigHeight;
    if (!height) throw Error(`Missing scale for ${u.id}`);
    u.scale.fill(u.tall / height);
  }
  m.anchors = sockets(u, m);
  bake(u.key, m.parts[0], u.url, m);
  m.anchors = null;
  paint(u.url, u.key);
  const gear = [];
  m.scene.traverse((node) => gear.push(...(node.userData.props ?? [])));
  for (const [i, p] of gear.entries()) {
    const id = `${u.url.split('/')[0]}/${p.id}`;
    const held = await getModel(id);
    mountWeapon(m, held, p);
    const key = `${u.key}-weapon${i}`;
    bake(key, held.parts[0], id, m);
    paint(id, key);
    u.gear.push(key);
  }
  for (const [i, part] of m.parts.slice(1).entries()) {
    const name = `${u.key}-held${i}`;
    if (u.contract) {
      const file = u.url.startsWith('thornwood') ? 'color-5.jpeg' : 'color-4.png';
      texture(`units/${u.role}/${file}`, name, 512);
    } else palette(part.geometry, name, dst, u.url, i + 1);
    bake(name, part, 'unused', m);
    geom[name].palette = !u.contract;
    u.gear.push(name);
  }
  u.height = geom[u.key].max[1] + 0.23 / u.scale[0];
  if (!Number.isFinite(u.height + u.stride + u.body)) throw Error(`Invalid scale ${u.id}`);
}
async function hire(rules, dst, d, ids) {
  let source;
  if (d.copy) source = rules.units[ids.get(d.copy)];
  if (d.role === 'hammer-guard') source = rules.units[24];
  if (source) {
    d.model = source.key;
    d.wild = source.wild;
    d.gear = source.gear;
    d.height = source.height;
    if (d.copy) {
      d.scale = source.scale;
      d.yaw = source.yaw;
      d.stride = source.stride;
    }
  } else {
    if (d.copy) throw Error(`Missing model ${d.copy}`);
    await rig(d, dst);
  }
  delete d.url;
  if (d.melee === false) d.high = d.height * d.scale[0] * 0.64;
  const b = rules.buildings.find((b) => b.key === (d.unique ? 'lordAltar' : 'mercenaryCamp'));
  b.train.push(rules.units.length);
  rules.units.push(d);
}
export async function visitors(rules, dst) {
  const ids = new Map();
  for (const row of rules.frontier.visitors) {
    const u = { ...row, spoils: rules.stores.source.findIndex((s) => s.key === row.reward) };
    if (u.spoils < 0) throw Error(`Missing spoils ${row.id}`);
    ids.set(row.id, rules.units.length);
    await rig(u, dst);
    delete u.url;
    rules.units.push(u);
  }
  rules.frontier.chiefs = [0, 1, 2].map((i) => ids.get(`chief${i}`));
  delete rules.frontier.visitors;
  for (const d of rules.contracts) await hire(rules, dst, d, ids);
  delete rules.contracts;
  for (const d of rules.maps)
    for (const c of d.layer.camps) {
      c.members = c.party.map((a) => {
        if (!ids.has(a)) throw Error(`Unknown guard ${a}`);
        return ids.get(a);
      });
      delete c.party;
    }
}
