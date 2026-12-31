// Bake a shared pose stream for each actor and its separate weapon meshes. Clip boundaries match the native army.
import { execFileSync } from 'node:child_process';
import { readFileSync as read } from 'node:fs';
import * as T from 'three';
import { emit, fine, geom, sample, texture } from '../../../experiments/godot-siege/baker.mjs';
import { corrections, dressedModel as getModel } from './bind.mjs';
import { clear } from './clearance.mjs';
import { BORNE, cradle } from './cradle.mjs';
import { fall } from './fall.mjs';
import { fingers } from './fingers.mjs';
import { mend, mended } from './mend.mjs';
import { inRow, poised as settled } from './poise.mjs';
import { model, paint, reduce } from './siege-forms.mjs';
import { skin } from './skins.mjs';
import { socketNames, sockets } from './sockets.mjs';
import { CAST_CLIPS, castClips } from './stag.mjs';
import { swing } from './swings.mjs';
import { catchSpear, flights, hammerGrip, poised, poisedCast, spearGrip, windup } from './tide-motion.mjs';
import { artillery, fitBarrel, maps } from './wardrobe.mjs';

const dir = 'games/bastion3d/src/assets/';
// Untextured fittings such as the wolf's teeth retain their vertex colours.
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
  if (model.owner === 'visitor-T1') model.haft = grip;
}

/** Its clips in the order they are baked, and how many poses each has. */
function rounds(m) {
  const cycle = ['Walk', 'Attack', 'Death', 'Idle', ...(m.special ?? [])];
  return { cycle, lengths: cycle.map((c) => m.deeds?.find((d) => d.base >= 80 && d.clip === c)?.frames ?? 20) };
}
function bake(key, part, m) {
  const { cycle, lengths } = rounds(m);
  const poses = lengths.reduce((a, b) => a + b);
  const anchors = [];
  const faces = fingers(key, part, fine(part, m.budget ?? 4500), m.staff);
  const adjust = corrections(part);
  const catching = key === 'visitor-HB' ? catchSpear(m) : null;
  const show = settled(m, inRow(cycle, lengths), (cb, bare) =>
    sample(m, cycle, lengths, bare ? cb : clear(m.owner, m, cb)),
  );
  swing(m, key, part, faces, poses, (cb) =>
    show((i) => {
      if (m.anchors) anchors.push(m.anchors.map((f) => f()));
      catching?.(i);
      adjust(cb, i);
    }),
  );
  if (anchors.length) geom[key].anchors = anchors;
  if (m.deeds) geom[key].loose = true;
  if (geom[key].rows * poses > 16384) throw Error(`Oversize actor atlas ${key}`);
}
/** What hovers before it gets a point of its own, clear of the body in every pose. */
function bear(key, m, dst) {
  const g = geom[key];
  const data = read(`${dst + key}.vat`);
  const vat = new Uint16Array(data.buffer, data.byteOffset, data.length / 2);
  const palms = ['handR', 'handL'].map((name) => g.sockets.indexOf(name));
  const hands = g.anchors.map((row) => palms.map((k) => row[k]));
  const places = cradle(g, vat, hands, rounds(m).lengths, BORNE[key]);
  g.anchors = g.anchors.map((row, i) => [...row, places[i]]);
  g.sockets.push('book');
}
/** Triangles up close, by its rank. The painted relief carries the rest. */
const detail = (u) => (u.hp > 4000 ? 44000 : u.hp > 600 ? 26000 : 22000);
/** A fighter with moves of its own: their clips, and triangles by its rank. */
function learn(m, u, { blow, skills }) {
  m.deeds = [blow, ...skills];
  m.special = skills.map((d) => d.clip);
  m.budget = detail(u);
}
async function fittings(m, u, dst) {
  if (u.key === 'visitor-ogre') {
    const club = await model('club');
    const name = 'visitor-ogre-held0';
    const socket = m.parts[1].parent;
    if (socket.name !== 'War_club') throw Error('Ogre weapon socket changed');
    socket.clear().add(club);
    const mesh = club.geometry;
    mesh.setIndex(new T.BufferAttribute(reduce(mesh, 7300, mesh.index.array, 1.2, true), 1));
    bake(name, club, m);
    paint('club', dst, name, 1024);
    geom[name].skin = { finish: [1, 0, 0.05, 1], relief: true };
    u.gear.push(name);
    return;
  }
  for (const [i, part] of m.parts.slice(1).entries()) {
    const name = `${u.key}-held${i}`;
    if (artillery[u.key]) {
      const file = await fitBarrel(part, artillery[u.key]);
      bake(name, part, m);
      maps(name, [file], dst, 1024);
      u.gear.push(name);
      continue;
    }
    if (u.contract) mend(part);
    if (!u.contract) palette(part.geometry, name, dst, u.url, i + 1);
    bake(name, part, m);
    if (u.contract) skin(u.url, name, dst, i + 1);
    else geom[name].palette = true;
    u.gear.push(name);
  }
}
function animate(m, u, gear, fighter, stag) {
  if (fighter) {
    learn(m, u, fighter);
    if (u.key === 'visitor-HB') poised(m);
    else if (u.key === 'visitor-T1') windup(m);
    else if (gear.length && ['arcane', 'tide'].includes(u.url.split('/')[0])) poisedCast(m);
  }
  if (u.id === 'caldera') {
    m.special = ['Fissure', 'Barrage', 'Eruption'];
  }
  if (u.id === 'crown-stag') {
    m.animations.push(...castClips(m.animations, stag));
    m.special = CAST_CLIPS;
  }
}

async function rig(u, stag, dst, fighter) {
  const m = await getModel(u.url);
  m.owner = u.key;
  mended(u.key, m);
  fall(m, u.url.split('/')[1]);
  m.budget = detail(u);
  const gear = [];
  m.scene.traverse((node) => gear.push(...(node.userData.props ?? [])));
  animate(m, u, gear, fighter, stag);
  const heldGear = [];
  for (const mount of gear) heldGear.push(await getModel(u.url.split('/')[0] + '/' + mount.id));
  if (gear.length) m.staff = { mount: gear[0], weapon: heldGear[0].parts[0] };
  m.anchors = sockets(u, m);
  bake(u.key, m.parts[0], m);
  const names = m.anchors ? socketNames(u, m) : [];
  if (names.length) geom[u.key].sockets = names;
  if (BORNE[u.key]) bear(u.key, m, dst);
  m.anchors = null;
  skin(u.url, u.key, dst);
  for (const [i, p] of gear.entries()) {
    const id = `${u.url.split('/')[0]}/${p.id}`;
    const held = heldGear[i];
    mend(held.parts[0]);
    if (u.key === 'visitor-T1') hammerGrip(held.parts[0]);
    if (u.key === 'visitor-HB') spearGrip(held.parts[0]);
    mountWeapon(m, held, p);
    const key = `${u.key}-weapon${i}`;
    bake(key, held.parts[0], m);
    const away = fighter?.keep ? flights(m.deeds) : [];
    if (away.length) geom[key].flights = away;
    skin(id, key, dst);
    u.gear.push(key);
  }
  await fittings(m, u, dst);
  if (JSON.stringify(u.gear) !== JSON.stringify(u.expected)) throw Error(`Invalid attachments for ${u.key}`);
}
/** Whoever has moves of its own: the first is its common blow. */
function moves(unit, { tide, sky, arcane }) {
  const m = [...sky.machines, ...arcane.kin].find((f) => f.unit === unit);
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
  spearGrip(spear.parts[0]);
  emit('tide-spear', spear.parts[0], fine(spear.parts[0], 3000), 0);
  texture('tide/W4/baseColor.jpeg', 'tide-spear', 512);
}
