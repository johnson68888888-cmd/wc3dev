// Bakes what stands by itself: weapons on show, what lies about the canyon and the forest, the horde's camps in the
// wild, and the small things of the ground. Alone from the repository root: node native/bastion/tools/props.mjs
import { writeFileSync as write } from 'node:fs';
import * as T from 'three';
import { fine, geom } from '../../../experiments/godot-siege/baker.mjs';
import { ARCANE } from '../../../games/bastion3d/src/data/arcane-lab.ts';
import { CANYON_MODELS } from '../../../games/bastion3d/src/data/canyon-lab.ts';
import { DOMAIN_DRESS, DRESS_LOOK, DRESS_ROOM, DRESSING } from '../../../games/bastion3d/src/data/domain-dress.ts';
import { DOMAIN } from '../../../games/bastion3d/src/data/domains.ts';
import { LAB_ROWS } from '../../../games/bastion3d/src/data/model-lab.ts';
import { THORNWOOD_MODELS } from '../../../games/bastion3d/src/data/thornwood-lab.ts';
import { ARMS } from '../../../games/bastion3d/src/data/tide-lab.ts';
import { CAMP_LOOK } from '../../../games/bastion3d/src/data/view.ts';
import { dressedModel } from './bind.mjs';
import { flatten, save } from './mesh-file.mjs';
import { skin } from './skins.mjs';
import { replaceSurface, tangentFrame } from './surfaces.mjs';

const DST = 'native/bastion/out/data/';
const NONE = 0;
/** What shines in a painting (client/lab/prop.gdshader): cold stones, embers, or the red inlay of the camps. */
const [COLD, WARM, INLAY] = [1, 2, 3];
const LAMPS = { ember: 4, pale: 5, violet: 6 };
const point = new T.Vector3();
const folder = (key, all) => Object.keys(all).find((f) => all[f].includes(key));
const FOLDERS = {
  ground: 'sedge meadow fern briar scree pebble granite schist basalt lavaBomb iceSpire iceThicket graveSod'.split(' '),
  missiles: 'fieldArrow siegeBolt siegeStone acidGlob frostDart'.split(' '),
  relics: 'bloodBlade goldFeather iceShard oathCrystal lootChest soulStone'.split(' '),
};

const meshes = {};
/** Every file is baked once. \`fit\`: its longest edge in metres, standing on the ground about its middle. */
async function bake(url, { fit, scale = 1, glow = NONE, grounded = false } = {}) {
  const key = `prop-${url.replace('../dev/', '').replaceAll('/', '-')}`;
  if (meshes[key]) return key;
  const model = await dressedModel(url);
  for (const [i, part] of model.parts.entries()) {
    if (part.geometry.userData.restored) tangentFrame(part.geometry);
    else await replaceSurface(url, part, i);
  }
  const box = new T.Box3();
  for (const part of model.parts) {
    const p = part.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) box.expandByPoint(point.fromBufferAttribute(p, i).applyMatrix4(part.matrixWorld));
  }
  const size = box.getSize(new T.Vector3());
  const mid = box.getCenter(new T.Vector3());
  const k = fit ? fit / Math.max(size.x, size.y, size.z) : scale;
  const off = fit || grounded ? [-k * mid.x, -k * box.min.y, -k * mid.z] : [0, 0, 0];
  const place = new T.Matrix4().makeScale(k, k, k).setPosition(...off);
  geom[key] = {};
  const pieces = model.parts.map((part, i) => {
    const full = Uint32Array.from(part.geometry.index.array);
    const name = i ? `${key}-${i}` : key;
    geom[name] ??= {};
    skin(url, name, DST, i);
    const relief = !!geom[name].skin?.relief;
    delete geom[name];
    const low = fine(part, Math.round(full.length * 0.05));
    return { ...save(DST, name, flatten(part, place), full, low), paint: name, glow, relief };
  });
  meshes[key] = pieces;
  return key;
}

const props = {};
/** One exhibit of several things: each a file and where it stands. */
async function show(id, name, things, more = {}) {
  const parts = [];
  for (const { url, x = 0, y = 0, z = 0, yaw = 0, ...how } of things) {
    parts.push({ mesh: await bake(url, how), x, y, z, yaw });
  }
  props[id] = { name, parts, ...more };
  console.log(id, name, parts.length);
}

for (const [id, a] of Object.entries(ARCANE).filter(([id]) => id[0] === 'W')) {
  const glow = ['W03', 'W06'].includes(id) ? WARM : COLD;
  await show(`arc-${id}`, a.name, [{ url: `arcane/${id}`, glow, grounded: true }], { hover: 0.7, turn: 0.6 });
}
for (const { id, name } of ARMS)
  await show(`tide-${id}`, name, [{ url: `tide/${id}`, grounded: true }], { hover: 0.1, turn: 0.5 });

const still = (m) => 'scenery' in m;
for (const m of CANYON_MODELS.filter(still))
  await show(m.model, m.name, [{ url: `canyon/${m.model}`, scale: m.scale, y: m.lift ?? 0, yaw: m.yaw ?? 0 }]);
for (const m of THORNWOOD_MODELS.filter(still)) {
  const dir = m.model === 'antler-stone' ? 'thornwood/' : '../dev/thornwood/';
  await show(m.model, m.name, [{ url: `${dir}${m.model}`, scale: m.scale }], { size: m.scale });
}

/** The horde's camps in the wild: a hearth, a totem or an altar, and what lies round it. */
const EXIT = -Math.PI / 2;
const CAMPS = [
  ['campfire', '火堆', 1.75, CAMP_LOOK.flame.z, [['bones', -2.2, -1.5, 0.4]]],
  [
    ...['campTotem', '羊头图腾', 3, CAMP_LOOK.totemZ],
    [
      ['cage', 2.4, -1.7, -0.5],
      ['bones', -2.3, -1.2, 2],
    ],
  ],
  [
    ...['campAltar', '血祭坛', 3.6, CAMP_LOOK.altarZ],
    [
      ['fungus', -2.7, -1.3, 0.8],
      ['totem', 2.8, -1.6, 0],
    ],
  ],
];
const camp = ([key, , fit, z, round], x = 0) => [
  { url: `camps/${key}`, fit, glow: key === 'campfire' ? NONE : INLAY, x, z, yaw: EXIT },
  ...round.map(([what, dx, dz, yaw]) => ({ url: `dress/${what}`, x: x + dx, z: dz, yaw })),
];
for (const c of CAMPS) await show(c[0], c[1], camp(c));
await show(
  'camps',
  '野怪营地',
  CAMPS.flatMap((c, i) => camp(c, (i - 1) * 7)),
);

/** What dresses each domain, side by side, and how it is lit in a match (client/frontier/dressing.gd). */
for (const [id, plan] of Object.entries(DOMAIN_DRESS)) {
  let x = 0;
  const row = [...new Set(plan.map(([what]) => what))].map((what) => {
    const { foot, glow, feet } = DRESSING[what];
    const wide = foot + (feet ? 2.7 : 1);
    x += wide;
    const it = { url: `dress/${what}`, glow: LAMPS[glow] ?? NONE, x };
    x += wide;
    return it;
  });
  await show(
    `dress-${id}`,
    `${DOMAIN[id].name}的装饰`,
    row.map((it) => ({ ...it, x: it.x - x / 2 })),
  );
}
const lit = Object.fromEntries(Object.entries(DRESSING).flatMap(([k, d]) => (d.glow ? [[k, d.glow]] : [])));
const dress = { ...DRESS_LOOK, sink: DRESS_ROOM.sink, lit };

/** The rows of small things, each on its own and then all of them. */
const small = (row, x0 = 0, z = 0) =>
  row.items.map((key, i) => ({
    url: `${folder(key, FOLDERS)}/${key}`,
    fit: key === 'siegeStone' || key === 'acidGlob' ? 0.78 : row.size,
    x: x0 + (i - (row.items.length - 1) / 2) * row.spacing,
    z,
    yaw: EXIT,
  }));
const slug = ['plants', 'stones', 'missiles', 'awakened', 'graves'];
for (const [i, row] of LAB_ROWS.entries()) await show(slug[i], row.name, small(row));
await show(
  'everything',
  '道具总览',
  LAB_ROWS.flatMap((row, i) => small(row, 0, (i - 2) * 2.4)),
);
write(`${DST}props.json`, JSON.stringify({ meshes, props, dress }));
