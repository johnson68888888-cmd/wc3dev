// Campaign telemetry sampled after the step. Never feed post-game defense information back to a commander.

import { playerDeputy } from '../src/ai/control-state.ts';
import { BLD } from '../src/buildings/buildings.ts';
import { CITY } from '../src/data/ai.ts';
import { HUMAN } from '../src/sim/faction.ts';
import { G } from '../src/sim/game-state.ts';
import { SIM_HZ } from '../src/sim/sim.ts';
import { SOL } from '../src/units/units.ts';
import { CELL, cellIdx, gBlock } from '../src/world/grid.ts';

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
  const defensePeaks = [0, 0];
  const gatePeaks = [0, 0];
  const gaps = [CITY.front * 8, CITY.outer * 8];
  const raids: { id: number; key: string; s: number; n: number }[] = [];
  const waves: { s: number; wave: number; kills?: unknown }[] = [];

  return {
    take() {
      if (waves.at(-1)?.wave !== G.wave) waves.push({ s: now(), wave: G.wave, kills: { ...G.siege.trial?.kills } });
      const p = playerDeputy().army?.patrol;
      if (
        p &&
        p.focus >= 0 &&
        p.focus !== raids.at(-1)?.id &&
        SOL.some((s) => s.alive && p.ids.includes(s.id) && s.order.kind === 'target' && s.order.target === -2 - p.focus)
      )
        raids.push({ s: now(), key: BLD[p.focus].def.key, id: p.focus, n: p.ids.length });
      if (G.step % (5 * SIM_HZ) === 0) measure(defensePeaks, gatePeaks, gaps);
    },
    result() {
      return {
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
