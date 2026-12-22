// Campaign telemetry sampled after the step. Never feed post-game defense information back to a commander.

import { playerDeputy } from '../src/ai/control-state.ts';
import { crossing } from '../src/ai/curtain.ts';
import { HORDE_F, horde } from '../src/ai/horde-state.ts';
import { BLD } from '../src/buildings/buildings.ts';
import { CITY } from '../src/data/ai.ts';
import { HUMAN } from '../src/sim/faction.ts';
import { G } from '../src/sim/game-state.ts';
import { SIM_HZ } from '../src/sim/sim.ts';
import { SOL } from '../src/units/units.ts';
import { CELL, cellIdx, gBlock } from '../src/world/grid.ts';
import { zInSight } from '../src/world/vision.ts';
import { Z, ZSTATE, zRowOf } from '../src/zombies/zombies.ts';

const now = () => Math.round(G.time * SIM_HZ) / SIM_HZ;
function terrain(x: number, z: number, r: number) {
  let n = 0;
  for (let i = -r; i <= r; i++)
    for (let j = -r; j <= r; j++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
      const c = cellIdx(x + i, z + j);
      if (c >= 0 && (gBlock[c] === CELL.water || gBlock[c] === CELL.cliff || gBlock[c] === CELL.tree)) n++;
    }
  return n;
}
const completeWall = (b: (typeof BLD)[number]) => b.f === HUMAN && b.alive && b.done && b.def.wall;
function measure(walls: number[], gates: number[], gaps: number[]) {
  const center = BLD.find((b) => b.f === HUMAN && b.def.key === 'cc');
  if (!center) return;
  for (const [index, r] of [CITY.front, CITY.outer].entries()) {
    let count = 0;
    let doors = 0;
    for (const b of BLD) {
      if (!completeWall(b)) continue;
      if (Math.max(Math.abs(b.x - center.x), Math.abs(b.z - center.z)) !== r) continue;
      count += b.cells.length;
      if (b.def.key === 'gate') doors++;
    }
    walls[index] = Math.max(walls[index], count);
    gates[index] = Math.max(gates[index], doors);
    if (doors) gaps[index] = Math.min(gaps[index], r * 8 - count - terrain(center.x, center.z, r));
  }
}
export function observeDefense(): { take(): void; result(): Record<string, unknown> } {
  const sealed = [0, 0];
  let castle = 0;
  let courtSeal = 0;
  const chiefs: Chief[] = [];
  const defensePeaks = [0, 0];
  const gatePeaks = [0, 0];
  const gaps = [CITY.front * 8, CITY.outer * 8];
  const raids: { id: number; key: string; s: number; n: number }[] = [];
  const waves: { s: number; wave: number; kills?: unknown }[] = [];

  return {
    take() {
      if (waves.at(-1)?.wave !== G.wave) waves.push({ s: now(), wave: G.wave, kills: { ...G.siege.trial?.kills } });
      trackRaids(raids);
      if (G.step % SIM_HZ === 0) observeCamps(chiefs);
      if (G.step % (5 * SIM_HZ) !== 0) return;
      measure(defensePeaks, gatePeaks, gaps);
      const b = BLD.find((o) => o.f === HUMAN && o.alive && o.def.key === 'cc');
      if (b && !castle) {
        const both = [CITY.front, CITY.outer].map((r, i) => {
          const ok = closed(b.x, b.z, r, HUMAN);
          if (ok && !sealed[i]) sealed[i] = now();
          return ok;
        });
        if (both.every(Boolean)) castle = now();
      }
      const line = horde()?.industry.line;
      if (!courtSeal && line?.court && closed(line.court.x, line.court.z, line.wing + 1, HORDE_F)) courtSeal = now();
    },
    result() {
      return {
        sealed,
        castle,
        courtSeal,
        chiefs,
        home: [G.campX, G.campZ],
        patrol: playerDeputy().army?.patrol,
        defensePeaks,
        gatePeaks,
        gaps,
        waves,
        raids: raids.map((o) => ({ ...o, destroyed: !BLD[o.id].alive })),
      };
    },
  };
}

function closed(x: number, z: number, r: number, f: number) {
  const path: number[] = [];
  return !crossing(x, z, r, f, path) && crossing(x, z, r, f, path, true);
}
interface Chief {
  id: number;
  seen: number;
  joined: number;
  dead: number;
  wound: number;
}
function collectChiefs(chiefs: Chief[]) {
  if (!chiefs.length && G.step === SIM_HZ)
    for (const c of G.camps) if (c.chief) chiefs.push({ id: c.chief, seen: 0, joined: 0, dead: 0, wound: 0 });
}
function observeCamps(chiefs: Chief[]) {
  collectChiefs(chiefs);
  for (const c of chiefs) {
    if (c.dead) continue;
    const i = zRowOf(c.id, -1);
    c.wound = G.camps.find((b) => b.chief === c.id)?.provoked ?? 0;
    if (i < 0 || Z.state[i] === ZSTATE.dying) {
      c.dead = now();
      continue;
    }
    if (!c.seen && zInSight(i)) c.seen = now();
    if (!c.joined && Z.wave[i]) c.joined = now();
  }
}

function trackRaids(raids: { id: number; key: string; s: number; n: number }[]) {
  const p = playerDeputy().army?.patrol;
  if (
    p &&
    p.focus >= 0 &&
    p.focus !== raids.at(-1)?.id &&
    SOL.some((s) => s.alive && p.ids.includes(s.id) && s.order.kind === 'target' && s.order.target === -2 - p.focus)
  )
    raids.push({ s: now(), key: BLD[p.focus].def.key, id: p.focus, n: p.ids.length });

  const f = p?.far;
  if (f && f.focus >= 0 && f.focus !== raids.at(-1)?.id) {
    const n = SOL.filter(
      (s) =>
        s.alive &&
        (s.id === f.id || f.wing.includes(s.id)) &&
        s.order.kind === 'target' &&
        s.order.target === -2 - f.focus,
    ).length;
    if (n) raids.push({ s: now(), key: BLD[f.focus].def.key, id: f.focus, n });
  }
}
