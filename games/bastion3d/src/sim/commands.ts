// Player commands: every state change from input, UI, tests and replays goes through this table.

import { type CommandTable, createCommands } from '@wc3dev/core';
import type { HaltOrder, PointOrder } from '@wc3dev/rts/sim';
import { type BlueprintCmd, blueprintApply, blueprintCheck } from '../ai/blueprint.ts';
import { type ControlCmd, controlApply, controlCheck, type PilotCmd, pilotApply, pilotCheck } from '../ai/control.ts';
import { type DeputyCmd, deputyApply, deputyCheck } from '../ai/deputy-cmd.ts';
import { type HordeCmd, hordeApply, hordeCheck } from '../ai/horde-cmd.ts';
import { HORDE_F } from '../ai/horde-state.ts';
import { BLD, type Building, bDestroy, footprint, placeBuilding } from '../buildings/buildings.ts';
import { garrisonApply, garrisonCheck, garrisonRelease, unloadCheck } from '../buildings/garrison.ts';
import { investedCost, repairApply, repairCheck } from '../buildings/repair.ts';
import { techApply, techCheck } from '../buildings/research.ts';
import { buildCheck, foundBaseCheck } from '../buildings/tech.ts';
import { trainApply, trainCancel, trainCancelCheck, trainCheck } from '../buildings/train.ts';
import { upgradeApply, upgradeCheck } from '../buildings/upgrade.ts';
import { BLD_RULES } from '../data/building-rules.ts';
import { BDEF, type BuildingKey } from '../data/buildings.ts';
import type { FactionId } from '../data/factions.ts';
import type { ItemKey } from '../data/items.ts';
import type { TreeLevels } from '../data/legacy.ts';
import type { TechKey } from '../data/research.ts';
import type { SkillKey } from '../data/skills.ts';
import type { UnitKey } from '../data/units.ts';
import { type CheatCmd, cheatApply, cheatCheck } from '../dev/dev-cheats.ts';
import { craftApply, craftCheck } from '../gear/artifact.ts';
import { devourApply, devourCheck } from '../gear/devour.ts';
import {
  bagSalvageApply,
  bagSalvageCheck,
  rerollApply,
  rerollCheck,
  salvageApply,
  salvageCheck,
  socketApply,
  socketCheck,
  upApply,
  upCheck,
} from '../gear/forge.ts';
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
import { lootAutoApply, lootAutoCheck, reclaimApply, reclaimCheck } from '../gear/reclaim.ts';
import { heroUnit, moveItem, slotOk, useApply, useCheck } from '../heroes/hero.ts';
import { autocastApply, autocastCheck } from '../heroes/hero-autocast.ts';
import { buyApply, buyCheck, purifyApply, purifyCheck, sellApply, sellCheck } from '../heroes/hero-shop.ts';
import { castApply, castCheck, learnApply, learnCheck, talentApply, talentCheck } from '../heroes/hero-skills.ts';
import { sortBag } from '../heroes/hero-sort.ts';
import { boonApply, boonCheck } from '../meta/boons.ts';
import { legacyApply, legacyCheck } from '../meta/legacy-gear.ts';
import { IN, runGain } from '../meta/run-stats.ts';
import { uAttack, uHalt, uOrder } from '../units/unit-orders.ts';
import { SOL } from '../units/units.ts';
import { foundBaseAt } from '../world/found-base.ts';
import { Z, ZSTATE, zRowOf } from '../zombies/zombies.ts';
import { guardCommands } from './command-guard.ts';
import { E, EV } from './events.ts';
import { HUMAN } from './faction.ts';
import { callWaveNow, G } from './game-state.ts';
import type { BuildingId, DropId, SoldierId, ZombieId } from './ids.ts';
import { why } from './reason.ts';
import { pay } from './wallet.ts';

type CmdBody =
  | { t: 'foundBase'; x: number; z: number }
  | { t: 'build'; key: BuildingKey; x: number; z: number }
  | { t: 'demolish'; id: BuildingId }
  /** WC3 orders (packages/rts ORDER_RULES): to a point, stand, or attack one zombie; `queued` (Shift): after the
   *  orders each soldier already has, not instead of them */
  | { t: 'order'; ids: SoldierId[]; kind: PointOrder; x: number; z: number; queued?: true }
  | { t: 'halt'; ids: SoldierId[]; kind: HaltOrder }
  | { t: 'attack'; ids: SoldierId[]; zid: ZombieId; queued?: true }
  | { t: 'rally'; id: BuildingId; x: number; z: number; unit?: SoldierId }
  /** soldiers walk into a building with garrison slots; unload lets everyone inside out (garrison.ts) */
  | { t: 'garrison'; ids: SoldierId[]; id: BuildingId }
  | { t: 'unload'; id: BuildingId; slot?: number }
  | { t: 'train'; id: BuildingId; unit: UnitKey }
  /** removes entry `index` of a building's training queue and refunds it */
  | { t: 'cancelTrain'; id: BuildingId; index: number }
  | { t: 'repair'; ids: BuildingId[]; all?: true }
  | ControlCmd
  | PilotCmd
  | { t: 'upgrade'; id: BuildingId }
  | { t: 'callWave' }
  /** the hero's inventory: buy / sell at a shop nearby, use (drink) or move an item between slots */
  | { t: 'buy'; item: ItemKey }
  | { t: 'sell'; slot: number }
  | { t: 'use'; slot: number }
  | { t: 'moveItem'; from: number; to: number }
  | { t: 'sortBag' }
  /** the hero puts dropped gear down where it stands */
  | { t: 'dropItem'; slot: number }
  /** the hero walks to an item on the ground and takes it */
  | { t: 'pickup'; drop: DropId }
  /** ground loot (reclaim.ts): the hero takes the drops around it of quality ≥ min; the dawn reclaim; auto-salvage */
  | { t: 'pickArea'; min: number }
  | { t: 'reclaim' }
  | { t: 'lootAuto'; q: number }
  /** the forge at a shop nearby: salvage, upgrade or reroll the gear in a slot */
  | { t: 'salvage'; slot: number }
  /** salvages the backpack's plain gear at once (SALVAGE_BAG) */
  | { t: 'salvageBag'; q: number }
  | { t: 'gearUp'; slot: number }
  | { t: 'reroll'; slot: number }
  | { t: 'socket'; slot: number }
  /** crafts the hero's artifact at an altar nearby */
  | { t: 'craft' }
  /** feeds the gear in a slot to the soul box carried, at an altar nearby */
  | { t: 'devour'; slot: number }
  /** lifts a curse at a shop nearby, for gold */
  | { t: 'purify'; slot: number }
  /** recorded at the start of a game: the vault item it brings in, legacy talents, the trial level (legacy-gear.ts) */
  | { t: 'legacy'; gear: Gear | null; tree: TreeLevels; trial: number }
  /** hero skills: learn one level, pick a talent of a tier, cast (x / z: the target point; self casts ignore it) */
  | { t: 'learn'; skill: SkillKey }
  | { t: 'talent'; tier: number; pick: number }
  | { t: 'cast'; skill: SkillKey; x: number; z: number }
  /** flips a skill's autocast (hero-autocast.ts) */
  | { t: 'autocast'; skill: SkillKey }
  /** picks one of the dawn 3-choice wave boons (boons.ts) */
  | { t: 'boon'; index: number }
  /** researches one level of weapon / armor / fort tech (research.ts) */
  | { t: 'research'; key: TechKey }
  /** the build deputy's switch, reserve, style and return delay (ai/deputy-cmd.ts) */
  | DeputyCmd
  | BlueprintCmd
  /** the horde commander's side picks and charges (ai/horde-cmd.ts): horde faction only */
  | HordeCmd
  /** dev console (dev-cheats.ts); recorded like any command */
  | CheatCmd;
/** A command, issued by faction `f` (absent: the player). `build` places for any faction that builds (its own wallet,
 *  list and ground); the others act on the player's things. */
export type Cmd = CmdBody & { f?: FactionId };

type World = typeof G;
/** Building `id` when it is the player's (the commands other than `build` act on the player's things only). */
const bld = (id: BuildingId): Building | undefined => (BLD[id]?.f === HUMAN ? BLD[id] : undefined);
const alive = (id: BuildingId): Building | undefined => (bld(id)?.alive ? bld(id) : undefined);
const soldiers = (ids: readonly SoldierId[]) => SOL.filter((s) => s.alive && ids.includes(s.id));
const buildings = (ids: readonly BuildingId[]): Building[] => ids.map(bld).filter((b) => b !== undefined);
/** Why zombie `id` can't be ordered attacked: gone or dying; '' when it can. */
const zombieCheck = (id: ZombieId): string => {
  const i = zRowOf(id, -1);
  return i < 0 || Z.state[i] === ZSTATE.dying ? why('targetGone') : '';
};

/** Command entry for an inventory-slot action: checks `slotOk` before calling `check` / `apply`. */
const slotCmd = (
  check: (slot: number) => string,
  apply: (slot: number) => void,
): {
  validate: (_w: World, c: { slot: number }) => string | null;
  apply: (_w: World, c: { slot: number }) => void;
} => ({
  validate: (_w, c) => (slotOk(c.slot) ? check(c.slot) || null : why('noSlot')),
  apply: (_w, c) => apply(c.slot),
});

const TABLE: CommandTable<World, Cmd> = {
  foundBase: {
    validate: (_w, c) => foundBaseCheck(c.x, c.z) || null,
    apply: (_w, c) => foundBaseAt(c.x, c.z, true),
  },
  build: {
    validate: (_w, c) => buildCheck(c.f ?? HUMAN, BDEF[c.key], footprint(BDEF[c.key], c.x, c.z)) || null,
    apply: (_w, c) => {
      const def = BDEF[c.key];
      const fp = footprint(def, c.x, c.z);
      const f = c.f ?? HUMAN;
      pay(f, def);
      placeBuilding(c.key, fp.cx, fp.cz, false, f);
    },
  },
  demolish: {
    validate: (_w, c) => (alive(c.id) && alive(c.id)?.def.key !== 'cc' ? null : why('cantDemolish')),
    apply: (_w, c) => {
      const b = BLD[c.id];
      const refund = investedCost(b);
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
    validate: (_w, c) => (soldiers(c.ids).length ? null : why('noSoldier')),
    apply: (_w, c) => uOrder(soldiers(c.ids), c.kind, c.x, c.z, c.queued),
  },
  halt: {
    validate: (_w, c) => (soldiers(c.ids).length ? null : why('noSoldier')),
    apply: (_w, c) => uHalt(soldiers(c.ids), c.kind),
  },
  attack: {
    validate: (_w, c) => (!soldiers(c.ids).length ? why('noSoldier') : zombieCheck(c.zid) || null),
    apply: (_w, c) => uAttack(soldiers(c.ids), c.zid, c.queued),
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
    validate: (_w, c) => trainCheck(bld(c.id), c.unit) || null,
    apply: (_w, c) => trainApply(BLD[c.id], c.unit),
  },
  cancelTrain: {
    validate: (_w, c) => trainCancelCheck(bld(c.id), c.index) || null,
    apply: (_w, c) => trainCancel(BLD[c.id], c.index),
  },
  repair: {
    validate: (_w, c) => repairCheck(buildings(c.ids)) || null,
    apply: (_w, c) => repairApply(buildings(c.ids), c.all),
  },
  upgrade: {
    validate: (_w, c) => upgradeCheck(bld(c.id)) || null,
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
    apply: () => sortBag(G.hero.items, G.hero.counts),
  },
  dropItem: slotCmd(dropCheck, dropApply),
  pickup: { validate: (_w, c) => pickupCheck(c.drop) || null, apply: (_w, c) => pickupApply(c.drop) },
  pickArea: { validate: (_w, c) => pickAreaCheck(c.min) || null, apply: (_w, c) => pickAreaApply(c.min) },
  reclaim: { validate: () => reclaimCheck() || null, apply: reclaimApply },
  lootAuto: { validate: (_w, c) => lootAutoCheck(c.q) || null, apply: (_w, c) => lootAutoApply(c.q) },
  salvage: slotCmd(salvageCheck, salvageApply),
  salvageBag: { validate: (_w, c) => bagSalvageCheck(c.q) || null, apply: (_w, c) => bagSalvageApply(c.q) },
  gearUp: slotCmd(upCheck, upApply),
  reroll: slotCmd(rerollCheck, rerollApply),
  purify: slotCmd(purifyCheck, purifyApply),
  craft: { validate: () => craftCheck() || null, apply: craftApply },
  devour: slotCmd(devourCheck, devourApply),
  socket: slotCmd(socketCheck, socketApply),
  legacy: {
    validate: (_w, c) => legacyCheck(c.gear, c.tree, c.trial) || null,
    apply: (_w, c) => legacyApply(c.gear, c.tree, c.trial),
  },
  learn: { validate: (_w, c) => learnCheck(c.skill) || null, apply: (_w, c) => learnApply(c.skill) },
  talent: { validate: (_w, c) => talentCheck(c.tier, c.pick) || null, apply: (_w, c) => talentApply(c.tier, c.pick) },
  cast: { validate: (_w, c) => castCheck(c.skill, c.x, c.z) || null, apply: (_w, c) => castApply(c.skill, c.x, c.z) },
  autocast: { validate: (_w, c) => autocastCheck(c.skill) || null, apply: (_w, c) => autocastApply(c.skill) },
  boon: { validate: (_w, c) => boonCheck(c.index) || null, apply: (_w, c) => boonApply(c.index) },
  research: { validate: (_w, c) => techCheck(c.key) || null, apply: (_w, c) => techApply(c.key) },
  heroPilot: { validate: (_w, c) => pilotCheck(c) || null, apply: (_w, c) => pilotApply(c) },
  ctl: { validate: (_w, c) => controlCheck(c) || null, apply: (_w, c) => controlApply(c) },
  blueprint: { validate: (_w, c) => blueprintCheck(c) || null, apply: (_w, c) => blueprintApply(c) },
  deputy: { validate: (_w, c) => deputyCheck(c) || null, apply: (_w, c) => deputyApply(c) },
  horde: { validate: (_w, c) => hordeCheck(c) || null, apply: (_w, c) => hordeApply(c) },
  cheat: { validate: (_w, c) => cheatCheck(c.op) || null, apply: (_w, c) => cheatApply(c.op) },
};

guardCommands(TABLE, { horde: HORDE_F, build: 'any' });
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
