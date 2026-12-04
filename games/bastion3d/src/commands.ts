// Player commands: every state change from input, UI, tests and replays goes through this table.
import { type CommandTable, createCommands } from '@wc3dev/core';
import { type Building, bDestroy, BLD, footprint, placeBuilding, placeCheck } from './buildings.ts';
import { BDEF, type BuildingKey } from './data/buildings.ts';
import { E, EV } from './events.ts';
import { WAVES } from './data/game.ts';
import { callWaveNow, G } from './game.ts';
import { SOL, trainApply, trainCheck, uOrder } from './units.ts';
import type { UnitKey } from './data/units.ts';
import { investedCost, repairApply, repairCheck } from './repair.ts';
import { upgradeApply, upgradeCheck } from './upgrade.ts';

export type Cmd =
  | { t: 'build'; key: BuildingKey; x: number; z: number }
  | { t: 'demolish'; id: number }
  | { t: 'order'; ids: number[]; x: number; z: number }
  | { t: 'rally'; id: number; x: number; z: number }
  | { t: 'train'; id: number; unit: UnitKey }
  | { t: 'repair'; ids: number[] }
  | { t: 'upgrade'; id: number }
  | { t: 'callWave' };

type World = typeof G;
const bld = (id: number): Building | undefined => BLD[id];
const alive = (id: number): Building | undefined => (bld(id)?.alive ? bld(id) : undefined);
const soldiers = (ids: readonly number[]) => SOL.filter((s) => s.alive && ids.includes(s.id));
const buildings = (ids: readonly number[]): Building[] => ids.map(bld).filter((b) => b !== undefined);

const TABLE: CommandTable<World, Cmd> = {
  build: {
    validate: (_w, c) => placeCheck(BDEF[c.key], footprint(BDEF[c.key], c.x, c.z)) || null,
    apply: (w, c) => {
      const def = BDEF[c.key];
      const fp = footprint(def, c.x, c.z);
      w.gold -= def.gold;
      w.wood -= def.wood;
      placeBuilding(c.key, fp.cx, fp.cz);
    },
  },
  demolish: {
    validate: (_w, c) => (alive(c.id) && alive(c.id)?.def.key !== 'cc' ? null : '无法拆除'),
    apply: (w, c) => {
      const b = BLD[c.id];
      const refund = investedCost(b);
      w.gold += Math.floor(refund.gold / 2);
      w.wood += Math.floor(refund.wood / 2);
      bDestroy(b, true);
      EV.emit(E.demolished, b.x, 0, b.z, 0, b.id);
    },
  },
  order: {
    validate: (_w, c) => (soldiers(c.ids).length ? null : '没有士兵'),
    apply: (_w, c) => uOrder(soldiers(c.ids), c.x, c.z),
  },
  rally: {
    validate: (_w, c) => (alive(c.id)?.def.key === 'barracks' ? null : '无法设置集结点'),
    apply: (_w, c) => {
      BLD[c.id].rally = [c.x, c.z];
    },
  },
  train: {
    validate: (_w, c) => trainCheck(bld(c.id), c.unit) || null,
    apply: (_w, c) => trainApply(BLD[c.id], c.unit),
  },
  repair: {
    validate: (_w, c) => repairCheck(buildings(c.ids)) || null,
    apply: (_w, c) => repairApply(buildings(c.ids)),
  },
  upgrade: {
    validate: (_w, c) => upgradeCheck(bld(c.id)) || null,
    apply: (_w, c) => upgradeApply(BLD[c.id]),
  },
  callWave: {
    validate: (w) => (w.wave < WAVES && !w.over ? null : '没有更多尸潮'),
    apply: () => callWaveNow(),
  },
};

export const CMD = createCommands<World, Cmd>(TABLE);

/** Runs a command now (between steps) and records it for replay. Returns '' on success, else the reason. */
export function command(c: Cmd): string {
  return CMD.run(G, G.step, c) ?? '';
}
/** Would `c` be accepted now? '' if yes, else the reason (UI previews). */
export function commandCheck(c: Cmd): string {
  return CMD.check(G, c) ?? '';
}
