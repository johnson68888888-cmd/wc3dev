// Bake the existing procedural layouts. No renderer, game ticks or JavaScript run in the shipped client.
import { foundBaseCheck } from '../../../games/bastion3d/src/buildings/tech.ts';
import { DEFAULT_MAP } from '../../../games/bastion3d/src/data/map.ts';
import { MAP_PRESETS } from '../../../games/bastion3d/src/data/map-presets.ts';
import { gSite, LAYER } from '../../../games/bastion3d/src/scenario/layer-gen.ts';
import { siteBoxes } from '../../../games/bastion3d/src/scenario/site-ground.ts';
import { G } from '../../../games/bastion3d/src/sim/game-state.ts';
import { DOMAINS, gDomain } from '../../../games/bastion3d/src/world/domain-ground.ts';
import { findRecommendedBase } from '../../../games/bastion3d/src/world/found-base.ts';
import { waveMouth } from '../../../games/bastion3d/src/world/front-grid.ts';
import { gBlock, gLevel, gWide, N, trees } from '../../../games/bastion3d/src/world/grid.ts';
import { gCorner } from '../../../games/bastion3d/src/world/heights.ts';
import { genMap } from '../../../games/bastion3d/src/world/map-gen.ts';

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
function layer() {
  const { doc, sites, camps, zones, zSpd, sSpd } = LAYER;
  return {
    sites: sites.map((p, j) => ({ ...doc.sites[j], ...p, boxes: siteBoxes(doc.sites[j]) })),
    camps: camps.map((p, j) => ({ ...doc.camps[j], ...p })),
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
