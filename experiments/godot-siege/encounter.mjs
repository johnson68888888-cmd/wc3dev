// Generate the common siege file using the game's combat code. Loaded only via the Vite SSR bundle.

import { BLD } from '../../games/bastion3d/src/buildings/buildings.ts';
import { ARENA } from '../../games/bastion3d/src/calamity/arena.ts';
import { as } from '../../games/bastion3d/src/calamity/hand.ts';
import { ownX, ownZ, worldX, worldZ } from '../../games/bastion3d/src/calamity/lens.ts';
import { preyNear } from '../../games/bastion3d/src/calamity/prey.ts';
import { kindred } from '../../games/bastion3d/src/calamity/war-mind.ts';
import { DEFAULT_RULES } from '../../games/bastion3d/src/data/rules.ts';
import { lateSiege } from '../../games/bastion3d/src/dev/late-siege-fixture.ts';
import { loadGame, saveGame } from '../../games/bastion3d/src/save/save.ts';
import { packBinary, unpackBinary } from '../../games/bastion3d/src/save/save-pack.ts';
import { stateHash } from '../../games/bastion3d/src/save/state-hash.ts';
import { EV } from '../../games/bastion3d/src/sim/events.ts';
import { G } from '../../games/bastion3d/src/sim/game-state.ts';
import { simStep } from '../../games/bastion3d/src/sim/sim.ts';
import { SOL } from '../../games/bastion3d/src/units/units.ts';
import { trees } from '../../games/bastion3d/src/world/grid.ts';
import { groundY } from '../../games/bastion3d/src/world/heights.ts';
import { Z, ZS, zCount, zIndex, zRemove } from '../../games/bastion3d/src/zombies/zombies.ts';

const moves = { K24: 'Uproot', N01: 'Sunder', V12: 'Banquet', M33: 'Devour', R01: 'Beats' };

function layout(m) {
  const k = m.hand.lens.k;
  const x = worldX(m.x);
  const z = worldZ(m.z);
  const dir = Math.atan2(G.campX - x, G.campZ - z);
  const d = m.form === 'N01' ? 7 : 10;
  const tx = ownX(x + d * Math.sin(dir));
  const tz = ownZ(z + d * Math.cos(dir));
  const target = preyNear(tx, tz, 20 / k).find((p) => p.kind === 'man');
  if (!target) throw Error('Missing opponent');
  m.mark = target;
  m.yaw = m.pyaw = Math.atan2(target.x - m.x, target.z - m.z);
  m.px = m.x;
  m.pz = m.z;
  m.start(moves[m.form]);
  return {
    id: m.form,
    clip: m.clip,
    label: m.nature.moves[m.clip].name,
    x: x - G.campX,
    z: z - G.campZ,
    y: groundY(x, z),
    k,
    yaw: m.yaw,
    ...m.clipOf(),
    target: target.key,
    at: 0,
  };
}
export function make() {
  lateSiege({ enemies: 10000, soldiers: 4000, five: true, rows: 0, district: 'bare', wide: true, mode: 'storm' });
  for (let i = Z.n - 10001; i >= 0; i--) zRemove(i);
  zIndex();
  zCount();
  for (let i = 0; i < Z.n; i++) Z.hp[i] = Z.mhp[i] = 350000;
  for (const m of kindred()) {
    m.duty.vigor *= 50;
    m.hp = m.full;
  }
  G.nextWave = G.time + 600;
  const casts = kindred().map((m) => as(m.hand, () => layout(m)));
  if (casts.length !== 5 || Z.n !== 10000 || SOL.length !== 4000 || ZS.active !== 10000) throw Error('Population');
  const buildings = BLD.map((b) => ({ key: b.def.key, x: b.x - G.campX, z: b.z - G.campZ, y: groundY(b.x, b.z) }));
  const meta = {
    casts,
    map: G.map,
    rules: { ...DEFAULT_RULES, horde: 'off' },
    step: G.step,
    t: G.time,
    camp: [G.campX, G.campZ],
    buildings,
    hash: stateHash(),
    enemies: ZS.active,
    army: SOL.length,
  };
  return { data: packBinary(saveGame()), meta };
}
export function reset(bytes) {
  loadGame(unpackBinary(bytes), { owned: true });
  EV.clear();
  return stateHash();
}
export function advance() {
  EV.clear();
  simStep(0.05);
}
export function info() {
  return {
    n: ZS.active,
    army: SOL.filter((s) => s.alive).length,
    kills: G.kills,
    step: G.step,
    hash: stateHash(),
    clips: kindred().map((m) => [m.clip, m.t.toFixed(2)]),
  };
}
export function marks() {
  return ARENA.omens.map((o) => ({
    kind: o.kind,
    t: o.at - ARENA.time,
    yaw: o.yaw,
    k: o.lens.k,
    x: (o.x - o.lens.x) * o.lens.k + o.lens.x - G.campX,
    z: (o.z - o.lens.z) * o.lens.k + o.lens.z - G.campZ,
    y: o.y * o.lens.k,
    size: o.size,
    path: o.path.slice(0, 6),
  }));
}
export function heights() {
  const a = new Float32Array(321 * 321);
  for (let j = 0; j < 321; j++)
    for (let i = 0; i < 321; i++) a[j * 321 + i] = groundY(G.campX + i - 160, G.campZ + j - 160);
  return a;
}
/** Same rows and window as `duelTrees` in web-build.mjs. */
export function forest() {
  return trees
    .filter((t) => Math.abs(t.x) < 150 && Math.abs(t.z) < 100)
    .map((t) => [t.x, groundY(t.x, t.z), t.z, t.s, t.rot, t.dead]);
}

export { airOf } from '../../games/bastion3d/src/calamity/prey.ts';
export { E, EV } from '../../games/bastion3d/src/sim/events.ts';
export { ARENA, as, G, groundY, kindred, SOL, saveGame, worldX, worldZ, Z, ZS };
