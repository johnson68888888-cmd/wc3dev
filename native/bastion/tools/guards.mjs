// Bake a shared pose stream for each actor and its separate weapon meshes. Clip boundaries match the native army.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync as read, readdirSync } from 'node:fs';
import * as T from 'three';
import { emit, fine, geom, getModel, sample, texture } from '../../../experiments/godot-siege/baker.mjs';
import { packedImage, REWRAPPED } from './atlas-image.mjs';
import { sockets } from './sockets.mjs';
import { CAST_CLIPS, castClips } from './stag.mjs';

const dir = 'games/bastion3d/src/assets/';
function paint(id, key, dst) {
  const [folder, name] = id.split('/');
  if (REWRAPPED.has(name)) {
    packedImage(`${dir + id}.glb`, '', `${dst + key}.png`, 768);
    return;
  }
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
  return grip;
}
function bake(key, part, m) {
  const skills = m.special ?? [];
  const cycle = ['Walk', 'Attack', 'Death', 'Idle', ...skills];
  const lengths = cycle.map((c) => m.deeds?.find((d) => d.base >= 80 && d.clip === c)?.frames ?? 20);
  const poses = lengths.reduce((a, b) => a + b);
  const death = m.animations.some((a) => a.name === 'Death');
  const anchors = [];
  const extra = new T.Group();
  extra.add(m.scene);
  emit(key, part, fine(part, m.budget ?? 4500), poses, (cb) =>
    sample(
      m,
      cycle,
      lengths,
      (i) => {
        if (!death) {
          const a = i >= 40 && i < 60 ? Math.min(1, (i - 40) / 13) : 0;
          extra.rotation.x = -Math.PI * 0.49 * a * a;
          extra.updateMatrixWorld(true);
        }
        if (m.anchors) anchors.push(m.anchors.map((f) => f()));
        cb(i);
      },
      m.pose,
    ),
  );
  if (anchors.length) geom[key].anchors = anchors;
  if (m.deeds) geom[key].loose = true;
  extra.remove(m.scene);
  m.scene.updateMatrixWorld(true);
  if (geom[key].rows * poses > 16384) throw Error(`Oversize actor atlas ${key}`);
}
/** A fighter with moves of its own: their clips, and triangles by its rank. */
function learn(m, u, { blow, skills }) {
  m.deeds = [blow, ...skills];
  m.special = skills.map((d) => d.clip);
  m.budget = u.hp > 4000 ? 22000 : u.hp > 600 ? 12000 : 8000;
}
/** A thrown weapon is out of the hand from the first beat to the second. */
const thrown = (deeds, grip) => (clip, t) => {
  const d = deeds.find((o) => o.clip === clip && o.hits.length === 2);
  grip.scale.setScalar(d && t >= d.hits[0] && t < d.hits[1] ? 0.0001 : 1);
};
async function rig(u, stag, dst, fighter) {
  const m = await getModel(u.url);
  if (fighter) learn(m, u, fighter);
  if (u.id === 'caldera') {
    m.special = ['Fissure', 'Barrage', 'Eruption'];
  }
  if (u.id === 'crown-stag') {
    m.animations.push(...castClips(m.animations, stag));
    m.special = CAST_CLIPS;
  }
  m.anchors = sockets(u, m);
  bake(u.key, m.parts[0], m);
  m.anchors = null;
  paint(u.url, u.key, dst);
  const gear = [];
  m.scene.traverse((node) => gear.push(...(node.userData.props ?? [])));
  for (const [i, p] of gear.entries()) {
    const id = `${u.url.split('/')[0]}/${p.id}`;
    const held = await getModel(id);
    const grip = mountWeapon(m, held, p);
    if (fighter?.keep) m.pose = thrown(m.deeds, grip);
    const key = `${u.key}-weapon${i}`;
    bake(key, held.parts[0], m);
    paint(id, key, dst);
    u.gear.push(key);
  }
  for (const [i, part] of m.parts.slice(1).entries()) {
    const name = `${u.key}-held${i}`;
    if (u.contract) {
      const file = u.url.startsWith('thornwood') ? 'color-5.jpeg' : 'color-4.png';
      texture(`units/${u.role}/${file}`, name, 512);
    } else palette(part.geometry, name, dst, u.url, i + 1);
    bake(name, part, m);
    geom[name].palette = !u.contract;
    u.gear.push(name);
  }
  if (JSON.stringify(u.gear) !== JSON.stringify(u.expected)) throw Error(`Invalid attachments for ${u.key}`);
}
/** Whoever has moves of its own: the first is its common blow. */
function moves(unit, { tide, sky }) {
  const m = sky.machines.find((f) => f.unit === unit);
  if (!m) return tide.fighters.find((f) => f.unit === unit);
  const [blow, ...skills] = m.clips.map((c) => ({ ...c, clip: c.act }));
  return { blow, skills };
}
export async function visitors(troops, media, stag, dst, rules) {
  for (const { key, url } of media) {
    const u = troops.get(key);
    await rig({ ...u, key, url, gear: [], expected: u.gear }, stag, dst, moves(u.key, rules));
  }
}
/** The empress's leviathan and the spear the hunters throw. */
export async function sea(tide) {
  const whale = await getModel('tide/V2');
  const poses = Math.ceil(tide.whale.seconds * 10) + 1;
  emit('tide-whale', whale.parts[0], fine(whale.parts[0], 20000), poses, (cb) => sample(whale, ['Hunt'], poses, cb));
  geom['tide-whale'].seconds = tide.whale.seconds;
  texture('tide/V2/baseColor.jpeg', 'tide-whale', 2048);
  const spear = await getModel('tide/W4');
  emit('tide-spear', spear.parts[0], fine(spear.parts[0], 3000), 0);
  texture('tide/W4/baseColor.jpeg', 'tide-spear', 512);
}
