// Bake the existing procedural layouts. No renderer, game ticks or JavaScript run in the shipped client.
import { foundBaseCheck } from '../../../games/bastion3d/src/buildings/tech.ts';
import { ARCANE_BOON } from '../../../games/bastion3d/src/data/arcane-wild.ts';
import { BEACON_FIRE, CAMPFIRE } from '../../../games/bastion3d/src/data/building-flow.ts';
import { SITE_PROPS } from '../../../games/bastion3d/src/data/building-study.ts';
import { CAMPS } from '../../../games/bastion3d/src/data/camps.ts';
import {
  fieldModel,
  frontierSite,
  HOUSE_SIZE,
  SITE_PARTS,
  WILDLIFE,
  woodlandModel,
} from '../../../games/bastion3d/src/data/frontier.ts';
import { HALL_POSTS, hallCamp, isHallSite } from '../../../games/bastion3d/src/data/hall-posts.ts';
import { DEFAULT_MAP } from '../../../games/bastion3d/src/data/map.ts';
import { LAYER_RULE, MAP_LOOK, MAP_SITE, ZONE } from '../../../games/bastion3d/src/data/map-layer.ts';
import { MAP_PRESETS } from '../../../games/bastion3d/src/data/map-presets.ts';
import { gSite, LAYER, siteName, siteReach } from '../../../games/bastion3d/src/scenario/layer-gen.ts';
import { siteBoxes } from '../../../games/bastion3d/src/scenario/site-ground.ts';
import { G } from '../../../games/bastion3d/src/sim/game-state.ts';
import { DOMAINS, gDomain } from '../../../games/bastion3d/src/world/domain-ground.ts';
import { findRecommendedBase } from '../../../games/bastion3d/src/world/found-base.ts';
import { waveMouth } from '../../../games/bastion3d/src/world/front-grid.ts';
import { gBlock, gLevel, gWide, N, trees } from '../../../games/bastion3d/src/world/grid.ts';
import { gCorner } from '../../../games/bastion3d/src/world/heights.ts';
import { genMap } from '../../../games/bastion3d/src/world/map-gen.ts';

import { party, visitors } from './visitors.mjs';

function regular(name, size, water, relief) {
  return { id: size, name, map: { ...DEFAULT_MAP, spawn: 'pick', size, water, relief } };
}
const layouts = [
  ...MAP_PRESETS,
  regular('小型林地', 'small', 'none', 'flat'),
  regular('中型湖区', 'medium', 'lakes', 'flat'),
  regular('巨型高地', 'giant', 'sea', 'highland'),
];

function cells() {
  const data = new Uint8Array(4 * N * N);
  for (let c = 0; c < N * N; c++) {
    const x = (c % N) - N / 2 + 0.5;
    const z = Math.floor(c / N) - N / 2 + 0.5;
    data[c * 4] = gBlock[c];
    data[c * 4 + 1] = gLevel[c];
    data[c * 4 + 2] = (gWide[c] ? 1 : 0) | (gSite[c] || waveMouth(c) ? 2 : 0) | (foundBaseCheck(x, z) ? 0 : 4);
    data[c * 4 + 3] = gDomain[c];
  }
  return data;
}
function trunks() {
  const data = new Float32Array(trees.length * 5);
  for (const [i, t] of trees.entries()) data.set([t.x, t.z, t.s, t.rot, +t.dead], i * 5);
  return new Uint8Array(data.buffer);
}
function prop(key, dx, dz, k, house = false) {
  const dir = woodlandModel(key) ? 'thornwood' : 'canyon';
  const { scale, yaw, lift } = fieldModel(key);
  const group = house || key === 'antler-stone' ? 'sites' : key === 'caravan-yak' ? 'units' : 'props';
  return {
    key,
    dx,
    dz,
    url: `${dir}/${key}`,
    file: `${group}/${key}/color-1.jpeg`,
    scale: scale * k,
    yaw: yaw ?? -Math.PI / 2,
    y: (lift ?? 0) * k,
  };
}
function standard(d) {
  const id = d.appearance ?? (d.kind === 'tower' ? 'ruin' : d.kind);
  if (id === 'campfire') return [{ key: 'brazier' }];
  const chan = id === 'wreck' ? 1 : 0;
  const list = [{ key: id, url: `buildings/${id}`, file: `terrain/${id}/BaseColor-${chan}.webp` }];
  if (id === 'mine' || id === 'lumber') {
    const tag = id === 'mine' ? 'ruts' : 'tuft';
    for (const [dx, dz] of id === 'mine' ? [SITE_PROPS.ruts] : SITE_PROPS.tuft) {
      list.push({ key: tag, dx, dz, url: `buildings/${tag}`, file: `terrain/${tag}/BaseColor-0.webp` });
    }
  }
  return list;
}
function hallModel(key) {
  const { model, s, top } = HALL_POSTS[key];
  const dir = key.startsWith('court') ? 'tide' : key.split('-')[0];
  const url = `${dir}/${model}`;
  return [
    {
      key,
      url,
      file: `${url}/baseColor.jpeg`,
      top,
      scale: s,
      yaw: dir === 'arcane' ? 0 : -Math.PI / 2,
      floor: dir === 'tide',
      y: dir === 'sky' ? -0.04 : 0,
    },
  ];
}
function parts(d) {
  const key = frontierSite(d);
  if (!key) return standard(d);
  if (isHallSite(key)) return hallModel(key);
  const k = HOUSE_SIZE[key] ?? 1;
  return [
    prop(key, 0, 0, k, true),
    ...SITE_PARTS[key].map(([id, x, z]) => prop(id, x, z, key === 'iron-mine' ? k : 1)),
  ];
}
function site(p, j) {
  const d = LAYER.doc.sites[j];
  const skin = d.appearance ?? d.kind;
  const hall = isHallSite(skin);
  const id = hall ? hallCamp(skin) : d.guard;
  const watch = id ? LAYER.doc.camps.findIndex((c) => c.id === id) : -1;
  if (id && watch < 0) throw new Error(`No guard ${id}`);
  const vision = MAP_SITE[d.kind].vision ?? MAP_SITE.vision;
  return {
    ...d,
    ...p,
    name: siteName(j),
    parts: parts(d),
    skin,
    hall,
    watch,
    vision,
    reach: siteReach(d),
    boxes: siteBoxes(d),
  };
}
export const frontier = {
  visitors,
  ...MAP_SITE,
  layer: LAYER_RULE,
  zones: ZONE,
  label: MAP_LOOK.label,
  beaconFire: BEACON_FIRE,
  campfire: CAMPFIRE,
  arcane: ARCANE_BOON,
  camps: CAMPS,
  wildlife: WILDLIFE,
  halls: HALL_POSTS,
};
function layer() {
  const { doc, sites, camps, zones, zSpd, sSpd } = LAYER;
  return {
    sites: sites.map(site),
    camps: camps.map((p, j) => ({ ...doc.camps[j], ...p, party: party(doc.camps[j]) })),
    zones: zones.map((p, j) => ({ ...doc.zones[j], ...p, zSpd: zSpd[j], sSpd: sSpd[j] })),
    sides: doc?.waveSides,
    domains: DOMAINS,
  };
}
export function atlas(write) {
  G.founded = false;
  return layouts.map(({ id, name, map }) => {
    genMap(map);
    const [x, z] = findRecommendedBase();
    const grid = cells();
    const core = {
      id,
      name,
      n: N,
      map,
      sides: LAYER.doc?.waveSides?.map((k) => [1, 3, 2, 0][k]),
      home: [x + 0.5, z + 0.5],
      trunks: trees.length,
    };
    write(id, [grid, new Uint8Array(gCorner.buffer), trunks()], JSON.stringify(layer()));
    return core;
  });
}
