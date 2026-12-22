// Campaign telemetry sampled after the step. Never feed post-game defense information back to a commander.

import { playerDeputy } from '../src/ai/control-state.ts';
import { crossing } from '../src/ai/curtain.ts';
import { HORDE_F, horde } from '../src/ai/horde-state.ts';
import { BLD } from '../src/buildings/buildings.ts';
import { CITY } from '../src/data/ai.ts';
import { ARMY } from '../src/data/army.ts';
import { frontierSite, isHire } from '../src/data/frontier.ts';
import { isGiant } from '../src/data/lords.ts';
import { LAYER } from '../src/scenario/layer-gen.ts';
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
function initialSupport(): Support {
  return {
    outpost: 0,
    peak: [0, 0, 0, 0, 0, 0],
    posts: {} as Record<string, number>,
    hall: 0,
    altar: 0,
    returning: 0,
    recovered: 0,
    hires: [] as { key: string; s: number; id: number }[],
  };
}
export function observeDefense(): { take(): void; result(): Record<string, unknown> } {
  const sealed = [0, 0];
  let castle = 0;
  let courtSeal = 0;
  const chiefs: Chief[] = [];
  const support = initialSupport();
  const retired = new Set<number>();
  const observed = new Set<number>();
  const defensePeaks = [0, 0];
  const gatePeaks = [0, 0];
  const gaps = [CITY.front * 8, CITY.outer * 8];
  const raids: { id: number; key: string; s: number; n: number }[] = [];
  const waves: { s: number; wave: number; kills?: unknown }[] = [];

  return {
    take() {
      if (waves.at(-1)?.wave !== G.wave) waves.push({ s: now(), wave: G.wave, kills: { ...G.siege.trial?.kills } });
      trackRaids(raids);
      observeCamps(chiefs);
      surveyTroops(support, retired, observed);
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
        support,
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
  focus: number;
  id: number;
  seen: number;
  joined: number;
  dead: number;
  wound: number;
}
function collectChiefs(chiefs: Chief[]) {
  if (!chiefs.length && G.step === SIM_HZ)
    for (const c of G.camps) if (c.chief) chiefs.push({ id: c.chief, focus: 0, seen: 0, joined: 0, dead: 0, wound: 0 });
}
function focused(id: number) {
  const t = playerDeputy().army?.patrol.hunt;
  return (
    t?.target === id &&
    SOL.some((s) => s.alive && t.ids.includes(s.id) && s.order.kind === 'target' && s.order.target === id)
  );
}
function observeCamps(chiefs: Chief[]) {
  collectChiefs(chiefs);
  for (const c of chiefs) {
    if (c.dead) continue;
    c.focus ||= focused(c.id) ? now() : 0;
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

interface Support {
  peak: number[];
  posts: Record<string, number>;
  outpost: number;
  hall: number;
  altar: number;
  returning: number;
  recovered: number;
  hires: { key: string; s: number; id: number }[];
}
function surveyHalls(record: Support) {
  if (!record.outpost && G.scn.mercenaries) record.outpost = now();
  for (const b of BLD) {
    if (!b.done || b.f !== HUMAN) continue;
    if (!record.hall && b.def.key === 'mercenaryCamp') record.hall = now();
    if (!record.altar && b.def.key === 'lordAltar') record.altar = now();
  }
}

const special = (key: string) => isGiant(key) || isHire(key);
function surveyTroops(record: Support, retired: Set<number>, observed: Set<number>) {
  surveyHalls(record);
  observeGuns(record);
  const a = playerDeputy().army;
  for (const s of SOL) {
    if (!s.alive || s.f !== HUMAN) continue;
    if (special(s.def.key) && !observed.has(s.id)) {
      observed.add(s.id);
      record.hires.push({ key: s.def.key, s: now(), id: s.id });
    }
    if (a?.patrol.returning.includes(s.id)) {
      if (!retired.has(s.id)) record.returning++;
      retired.add(s.id);
    } else if (
      retired.delete(s.id) &&
      s.hp >= s.def.hp * ARMY.returnHealth &&
      Math.hypot(s.x - G.campX, s.z - G.campZ) <= ARMY.pressureRange
    )
      record.recovered++;
  }
}

function observeGuns(r: Support) {
  const counts = [0, 0, 0, 0, 0, 0];
  for (const b of BLD) {
    if (!b.alive || !b.done || !b.def.range) continue;
    if (b.f === HUMAN) counts[0]++;
    if (b.f === HORDE_F) counts[1]++;
    const i = ['frost', 'D03', 'D04', 'D05'].indexOf(b.def.key);
    if (i >= 0) counts[i + 2]++;
  }
  for (let j = 0; j < counts.length; j++) r.peak[j] = Math.max(r.peak[j], counts[j]);
  LAYER.doc?.sites.forEach((s, i) => {
    if (G.scn.own[i]) r.posts[frontierSite(s) ?? s.id] ??= now();
  });
}
