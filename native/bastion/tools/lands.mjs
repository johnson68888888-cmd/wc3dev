// Bake the existing procedural layouts. No renderer, game ticks or JavaScript run in the shipped client.
import { foundBaseCheck } from '../../../games/bastion3d/src/buildings/tech.ts';
import { DRESSED } from '../../../games/bastion3d/src/scenario/domain-dress.ts';
import { gSite } from '../../../games/bastion3d/src/scenario/layer-gen.ts';
import { G } from '../../../games/bastion3d/src/sim/game-state.ts';
import { gDomain } from '../../../games/bastion3d/src/world/domain-ground.ts';
import { waveMouth } from '../../../games/bastion3d/src/world/front-grid.ts';
import { gBlock, gLevel, gWide, N, trees } from '../../../games/bastion3d/src/world/grid.ts';
import { gCorner } from '../../../games/bastion3d/src/world/heights.ts';
import { genMap } from '../../../games/bastion3d/src/world/map-gen.ts';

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
/** What dresses the domains, its feet already in the cells: what, where, its yaw and its size. */
const round = (v) => +v.toFixed(4);
const dress = () => DRESSED.map((d) => [d.what, d.x, d.z, round(d.turn), d.size]);
// This optional terrain pass generates only cell, height and tree buffers.
export function atlas(layouts, write) {
  G.founded = false;
  for (const { id, map, n, trunks: count } of layouts) {
    genMap(map);
    if (n !== N || trees.length !== count) throw Error(`Map geometry changed: ${id}`);
    write(id, [cells(), new Uint8Array(gCorner.buffer), trunks()], dress());
  }
}
