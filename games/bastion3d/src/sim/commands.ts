// Player commands: every state change from input, UI, tests and replays goes through this table.

import { type CommandTable, createCommands } from '@wc3dev/core';
import type { HaltOrder, PointOrder } from '@wc3dev/rts/sim';
import { type BlueprintCmd, blueprintApply, blueprintCheck } from '../ai/blueprint.ts';
import { type ControlCmd, controlApply, controlCheck, type PilotCmd, pilotApply, pilotCheck } from '../ai/control.ts';
import { type DeputyCmd, deputyApply, deputyCheck } from '../ai/deputy-cmd.ts';
import { type HordeCmd, hordeApply, hordeCheck } from '../ai/horde-cmd.ts';
import { HORDE_F } from '../ai/horde-state.ts';
import { ARMOURY_COMMANDS, type ArmouryCmd } from '../buildings/armoury.ts';
import { BLD, type Building, bDestroy, footprint, placeBuilding } from '../buildings/buildings.ts';
import { garrisonApply, garrisonCheck, garrisonRelease, unloadCheck } from '../buildings/garrison.ts';
import { investedCost, repairApply, repairCheck } from '../buildings/repair.ts';
import { buildCheck, clearGround, foundBaseCheck } from '../buildings/tech.ts';
import { trainApply, trainCancel, trainCancelCheck, trainCheck } from '../buildings/train.ts';
import { upgradeApply, upgradeCheck } from '../buildings/upgrade.ts';
import { BLD_RULES } from '../data/building-rules.ts';
import type { BuildingKey } from '../data/buildings.ts';
import type { FactionId } from '../data/factions.ts';
import { oriented } from '../data/footprint.ts';
import type { Jewel } from '../data/forge.ts';
import type { ItemKey } from '../data/items.ts';
import type { TreeLevels } from '../data/legacy.ts';
import { isHealer } from '../data/priest.ts';
import type { SkillKey } from '../data/skills.ts';
import { isProject } from '../data/studies.ts';
import type { UnitKey } from '../data/units.ts';
import { type CheatCmd, cheatApply, cheatCheck } from '../dev/dev-cheats.ts';
import { craftApply, craftCheck } from '../gear/artifact.ts';
import { bloodApply, bloodCheck } from '../gear/blood.ts';
import { devourApply, devourCheck } from '../gear/devour.ts';
import * as forge from '../gear/forge.ts';
import type { Gear } from '../gear/gear.ts';
import {
  dropApply,
  dropCheck,
  moveCheck,
  pickAreaApply,
  pickAreaCheck,
  pickupApply,
  pickupCheck,
} from '../gear/pickup.ts';
import { type Promotion, promoteApply, promoteCheck } from '../gear/promote.ts';
import { lootAutoApply, lootAutoCheck, reclaimApply, reclaimCheck } from '../gear/reclaim.ts';
import { type WishOrder, wishApply, wishCheck } from '../gear/wish.ts';
import { heroUnit, moveItem, useApply, useCheck } from '../heroes/hero.ts';
import { autocastApply, autocastCheck } from '../heroes/hero-autocast.ts';
import { buyApply, buyCheck, sellApply, sellCheck } from '../heroes/hero-shop.ts';
import { castApply, castCheck, learnApply, learnCheck, talentApply, talentCheck } from '../heroes/hero-skills.ts';
import { sortBag } from '../heroes/hero-sort.ts';
import { legacyApply, legacyCheck } from '../meta/legacy-gear.ts';
import { IN, runGain } from '../meta/run-stats.ts';
import { MECH_COMMANDS, type MechCmd } from '../sky/mech-cmd.ts';
import { targetCheck } from '../units/foe-target.ts';
import { uAttack, uHalt, uOrder } from '../units/unit-orders.ts';
import { orderedSoldiers as soldiers } from '../units/units.ts';
import { foundBaseAt } from '../world/found-base.ts';
import { BARTER_COMMAND, type BarterCmd } from './barter.ts';
import { guardCommands } from './command-guard.ts';
import { E, EV } from './events.ts';
import { HUMAN } from './faction.ts';
import { callWaveNow, G } from './game-state.ts';
import type { BuildingId, DropId, SoldierId, ZombieId } from './ids.ts';
import type { GearOptions } from './loot-state.ts';
import { why } from './reason.ts';
import { slotCmd } from './slot-cmd.ts';
import { pay } from './wallet.ts';

type CmdBody =
  | { t: 'foundBase'; x: number; z: number }
  | { t: 'demolish'; id: BuildingId }
  | { t: 'build'; key: BuildingKey; x: number; z: number; vertical?: boolean }
  /** WC3 orders (packages/rts ORDER_RULES): to a point, stand, or focus one enemy; `queued` (Shift): after the
   *  orders each soldier already has, not instead of them */
  | { t: 'order'; ids: SoldierId[]; kind: PointOrder; x: number; z: number; queued?: true }
  | { t: 'priestHeal'; ids: SoldierId[]; on: boolean }
  | { t: 'halt'; ids: SoldierId[]; kind: HaltOrder }
  | { t: 'attack'; ids: SoldierId[]; zid: ZombieId; queued?: true }
  | { t: 'attackBuilding'; ids: SoldierId[]; id: BuildingId; queued?: true }
  | { t: 'rally'; id: BuildingId; x: number; z: number; unit?: SoldierId }
  /** soldiers walk into a building with garrison slots; unload lets everyone inside out (garrison.ts) */
  | { t: 'garrison'; ids: SoldierId[]; id: BuildingId }
  | { t: 'unload'; id: BuildingId; slot?: number }
  | { t: 'train'; id: BuildingId; unit: UnitKey }
  /** removes entry `index` of a building's training queue and refunds it */
  | { t: 'cancelTrain'; id: BuildingId; index: number }
  | { t: 'repair'; ids: BuildingId[]; all?: true }
  | ControlCmd
  | (PilotCmd | MechCmd)
  | { t: 'upgrade'; id: BuildingId }
  | ({ t: 'callWave' } | { t: 'reclaim' })
  /** the hero's inventory: buy / sell at a shop nearby, use (drink) or move an item between slots */
  | { t: 'buy'; item: ItemKey }
  | ({ t: 'sell'; slot: number } | { t: 'use'; slot: number })
  | { t: 'moveItem'; from: number; to: number }
  | ({ t: 'wish' } & WishOrder)
  | { t: 'sortBag'; gain?: boolean }
  | { t: 'dropItem'; slot: number }
  | { t: 'pickup'; drop: DropId }
  | { t: 'pickArea'; min: number }
  | { t: 'lootAuto'; q: number; options?: GearOptions }
  | ({ t: 'salvage'; slot: number } | { t: 'salvageBag'; q: number })
  | { t: 'blood'; slot: number; wash?: boolean }
  | { t: 'gearUp'; slot: number }
  | ({ t: 'promote' } & Promotion)
  | { t: 'reroll'; slot: number; index?: number; pick?: number }
  | { t: 'socket'; slot: number; hole?: number; jewel?: Jewel | null }
  | { t: 'gearKeep'; slot: number }
  /** at an altar nearby: craft the hero's artifact; devour feeds a slot's gear to the soul box carried */
  | { t: 'craft' }
  | { t: 'devour'; slot: number }
  /** recorded at the start of a game: the vault item it brings in, legacy talents, the trial level (legacy-gear.ts) */
  | { t: 'legacy'; gear: Gear | null; tree: TreeLevels; trial: number }
  /** hero skills: learn one level, pick a talent of a tier, cast (x / z: the target point; self casts ignore it) */
  | { t: 'learn'; skill: SkillKey }
  | { t: 'talent'; tier: number; pick: number }
  | { t: 'cast'; skill: SkillKey; x: number; z: number }
  /** flips a skill's autocast (hero-autocast.ts) */
  | { t: 'autocast'; skill: SkillKey }
  | ArmouryCmd
  | BarterCmd
  /** the build deputy's switch, reserve, style and return delay (ai/deputy-cmd.ts) */
  | DeputyCmd
  | BlueprintCmd
  /** the horde commander's side picks and charges (ai/horde-cmd.ts): horde faction only */
  | HordeCmd
  /** dev console (dev-cheats.ts); recorded like any command */
  | CheatCmd;
/** A command, issued by faction `f` (absent: the player). `build` places for any faction that builds (its own wallet,
 *  list and ground); orders, training, repair and upgrades check the issuing faction. */
export type Cmd = CmdBody & { f?: FactionId };

type World = typeof G;
/** Only return buildings belonging to the issuer. */
const bld = (id: BuildingId, f: FactionId = HUMAN): Building | undefined => (BLD[id]?.f === f ? BLD[id] : undefined);
const alive = (id: BuildingId): Building | undefined => (bld(id)?.alive ? bld(id) : undefined);
const buildings = (ids: readonly BuildingId[], f: FactionId = HUMAN): Building[] =>
  ids.map((id) => bld(id, f)).filter((b) => b !== undefined);

const TABLE: CommandTable<World, Cmd> = {
  foundBase: {
    validate: (_w, c) => foundBaseCheck(c.x, c.z) || null,
    apply: (_w, c) => foundBaseAt(c.x, c.z, true),
  },
  build: {
    validate: (_w, c) => {
      const def = oriented(c.key, c.vertical);
      return buildCheck(c.f ?? HUMAN, def, footprint(def, c.x, c.z)) || null;
    },
    apply: (_w, c) => {
      const def = oriented(c.key, c.vertical);
      const fp = footprint(def, c.x, c.z);
      const f = c.f ?? HUMAN;
      pay(f, def);
      clearGround(def, fp);
      placeBuilding(c.key, fp.cx, fp.cz, false, f, c.vertical);
    },
  },
  demolish: {
    validate: (_w, c) => (alive(c.id) && alive(c.id)?.def.key !== 'cc' ? null : why('cantDemolish')),
    apply: (_w, c) => {
      const b = BLD[c.id];
      const refund = b.f === HUMAN && isProject(b.def.key) ? b.def : investedCost(b);
      const rate = b.done ? BLD_RULES.refund : BLD_RULES.cancelRefund;
      const rg = Math.floor(refund.gold * rate);
      const rw = Math.floor(refund.wood * rate);
      pay(b.f, { gold: rg, wood: rw }, -1);
      if (b.f === HUMAN) runGain(IN.refund, rg, rw);
      bDestroy(b, true);
      EV.emit(E.demolished, b.x, 0, b.z, 0, b.id);
    },
  },
  order: {
    validate: (_w, c) => (soldiers(c.ids, c.f).length ? null : why('noSoldier')),
    apply: (_w, c) => uOrder(soldiers(c.ids, c.f), c.kind, c.x, c.z, c.queued),
  },
  priestHeal: {
    validate: (_w, c) => (soldiers(c.ids).some((s) => isHealer(s.def.key)) ? null : why('noSoldier')),
    apply: (_w, c) => {
      for (const s of soldiers(c.ids)) if (isHealer(s.def.key)) s.autoHeal = c.on;
    },
  },
  halt: {
    validate: (_w, c) => (soldiers(c.ids).length ? null : why('noSoldier')),
    apply: (_w, c) => uHalt(soldiers(c.ids), c.kind),
  },
  attack: {
    validate: (_w, c) => (!soldiers(c.ids).length ? why('noSoldier') : targetCheck(c.zid)),
    apply: (_w, c) => uAttack(soldiers(c.ids), c.zid, c.queued),
  },
  attackBuilding: {
    validate: (_w, c) => (!soldiers(c.ids).length ? why('noSoldier') : targetCheck(-2 - c.id)),
    apply: (_w, c) => uAttack(soldiers(c.ids), -2 - c.id, c.queued),
  },
  rally: {
    validate: (_w, c) => {
      if (!alive(c.id)?.def.trains) return why('cantRally');
      return c.unit !== undefined && !soldiers([c.unit]).length ? why('targetGone') : null;
    },
    apply: (_w, c) => {
      BLD[c.id].rally = [c.x, c.z];
      BLD[c.id].rallyUnit = c.unit ?? null;
    },
  },
  garrison: {
    validate: (_w, c) => garrisonCheck(soldiers(c.ids), bld(c.id)) || null,
    apply: (_w, c) => garrisonApply(soldiers(c.ids), BLD[c.id]),
  },
  unload: {
    validate: (_w, c) => unloadCheck(bld(c.id), c.slot) || null,
    apply: (_w, c) => garrisonRelease(BLD[c.id], c.slot),
  },
  train: {
    validate: (_w, c) => trainCheck(bld(c.id, c.f), c.unit) || null,
    apply: (_w, c) => trainApply(BLD[c.id], c.unit),
  },
  cancelTrain: {
    validate: (_w, c) => trainCancelCheck(bld(c.id), c.index) || null,
    apply: (_w, c) => trainCancel(BLD[c.id], c.index),
  },
  repair: {
    validate: (_w, c) => repairCheck(buildings(c.ids, c.f)) || null,
    apply: (_w, c) => repairApply(buildings(c.ids, c.f), c.all),
  },
  upgrade: {
    validate: (_w, c) => upgradeCheck(bld(c.id, c.f)) || null,
    apply: (_w, c) => upgradeApply(BLD[c.id]),
  },
  callWave: {
    validate: (w) => (w.founded && w.wave < w.rules.waves && !w.over ? null : why(!w.founded ? 'needBase' : 'noWaves')),
    apply: () => callWaveNow(),
  },
  buy: { validate: (_w, c) => buyCheck(c.item) || null, apply: (_w, c) => buyApply(c.item) },
  sell: slotCmd(sellCheck, sellApply),
  use: slotCmd(useCheck, useApply),
  moveItem: {
    validate: (_w, c) => moveCheck(c.from, c.to) || null,
    apply: (_w, c) => moveItem(c.from, c.to),
  },
  sortBag: {
    validate: () => (heroUnit() ? null : why('noHero')),
    apply: (_w, c) => sortBag(G.hero.items, G.hero.counts, c.gain),
  },
  dropItem: slotCmd(dropCheck, dropApply),
  pickup: { validate: (_w, c) => pickupCheck(c.drop) || null, apply: (_w, c) => pickupApply(c.drop) },
  pickArea: { validate: (_w, c) => pickAreaCheck(c.min) || null, apply: (_w, c) => pickAreaApply(c.min) },
  reclaim: { validate: () => reclaimCheck() || null, apply: reclaimApply },
  lootAuto: {
    validate: (_w, c) => lootAutoCheck(c.q, c.options) || null,
    apply: (_w, c) => lootAutoApply(c.q, c.options),
  },
  salvage: slotCmd(forge.salvageCheck, forge.salvageApply),
  salvageBag: { validate: (_w, c) => forge.bagSalvageCheck(c.q) || null, apply: (_w, c) => forge.bagSalvageApply(c.q) },
  wish: { validate: (_w, c) => wishCheck(c) || null, apply: (_w, c) => wishApply(c) },
  blood: { validate: (_w, c) => bloodCheck(c.slot, c.wash) || null, apply: (_w, c) => bloodApply(c.slot, c.wash) },
  gearUp: slotCmd(forge.upCheck, forge.upApply),
  promote: { validate: (_w, c) => promoteCheck(c) || null, apply: (_w, c) => promoteApply(c) },
  reroll: {
    validate: (_w, c) => forge.rerollCheck(c.slot, c.index, c.pick) || null,
    apply: (_w, c) => forge.rerollApply(c.slot, c.index, c.pick),
  },
  craft: { validate: () => craftCheck() || null, apply: craftApply },
  devour: slotCmd(devourCheck, devourApply),
  socket: {
    validate: (_w, c) => forge.socketCheck(c.slot, c.hole, c.jewel) || null,
    apply: (_w, c) => forge.socketApply(c.slot, c.hole, c.jewel),
  },
  gearKeep: slotCmd(forge.keepCheck, forge.keepApply),
  legacy: {
    validate: (_w, c) => legacyCheck(c.gear, c.tree, c.trial) || null,
    apply: (_w, c) => legacyApply(c.gear, c.tree, c.trial),
  },
  learn: { validate: (_w, c) => learnCheck(c.skill) || null, apply: (_w, c) => learnApply(c.skill) },
  talent: { validate: (_w, c) => talentCheck(c.tier, c.pick) || null, apply: (_w, c) => talentApply(c.tier, c.pick) },
  cast: { validate: (_w, c) => castCheck(c.skill, c.x, c.z) || null, apply: (_w, c) => castApply(c.skill, c.x, c.z) },
  autocast: { validate: (_w, c) => autocastCheck(c.skill) || null, apply: (_w, c) => autocastApply(c.skill) },
  ...ARMOURY_COMMANDS,
  ...BARTER_COMMAND,
  ...MECH_COMMANDS,
  heroPilot: { validate: (_w, c) => pilotCheck(c) || null, apply: (_w, c) => pilotApply(c) },
  ctl: { validate: (_w, c) => controlCheck(c) || null, apply: (_w, c) => controlApply(c) },
  blueprint: { validate: (_w, c) => blueprintCheck(c) || null, apply: (_w, c) => blueprintApply(c) },
  deputy: { validate: (_w, c) => deputyCheck(c) || null, apply: (_w, c) => deputyApply(c) },
  horde: { validate: (_w, c) => hordeCheck(c) || null, apply: (_w, c) => hordeApply(c) },
  cheat: { validate: (_w, c) => cheatCheck(c.op) || null, apply: (_w, c) => cheatApply(c.op) },
};

guardCommands(TABLE, { horde: HORDE_F, build: 'any', barter: 'any' });
export const CMD = createCommands<World, Cmd>(TABLE);

let locked = '';
/** While `reason` is set, command() refuses with it (replay playback feeds CMD directly). */
export function lockCommands(reason: string): void {
  locked = reason;
}

/** Runs a command now (between steps) and records it for replay. Returns '' on success, else the reason. */
export function command(c: Cmd): string {
  return locked || (CMD.run(G, G.step, c) ?? '');
}
