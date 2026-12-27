// Save / load: a structured-clone snapshot of the whole sim; a loaded game continues exactly like the original.
import type { Recorded } from '@wc3dev/core';
import { refreshMutations } from '../ai/horde-economy.ts';
import { type ArcaneSave, arcaneLoad, arcaneSave } from '../arcane/state.ts';
import { BOSS } from '../boss/boss-state.ts';
import { crushLoad, crushSave, type Fall } from '../boss/tree-crush.ts';
import { BLD, type Building } from '../buildings/buildings.ts';
import { levelStats } from '../buildings/upgrade.ts';
import { type CalamitySave, calamityLoad, calamitySave } from '../calamity/state.ts';
import type { BuildingKey } from '../data/buildings.ts';
import { oriented } from '../data/footprint.ts';
import { UDEF, type UnitKey } from '../data/units.ts';
import { ghoulDef } from '../heroes/ghouls.ts';
import { heroDef } from '../heroes/hero.ts';
import { RUN, runReset } from '../meta/run-stats.ts';
import { restoreRim } from '../scenario/rim.ts';
import { CMD, type Cmd } from '../sim/commands.ts';
import { EV } from '../sim/events.ts';
import { useMap } from '../sim/game.ts';
import { G, type Game } from '../sim/game-state.ts';
import { rngStates, setRngStates } from '../sim/sim-rng.ts';
import { type SkySave, skyLoad, skySave } from '../sky/state.ts';
import { type CourtSave, courtLoad, courtSave } from '../tide/state.ts';
import { regrowLoad, regrowSave } from '../trees/tree-regrow.ts';
import { P, type ProjSave } from '../units/projectiles.ts';
import { solIndex } from '../units/soldier-grid.ts';
import { rankedDef, rankOf } from '../units/soldier-rank.ts';
import { indexSoldiers, SOL, SOL_IDS, type Soldier } from '../units/units.ts';
import {
  CAMP,
  CELL,
  dropTrees,
  gBlock,
  gCut,
  gFire,
  gRotBlock,
  LAYOUT,
  type Stump,
  TREE_FELLS,
  terrData,
  trees,
} from '../world/grid.ts';
import { type VisionSave, visionLoad, visionSave } from '../world/vision.ts';
import { prepareGuardRoutes } from '../zombies/guard-flow.ts';
import { prepareMarch } from '../zombies/nest-march.ts';
import { noiseClear } from '../zombies/noise.ts';
import { Z, Z_IDS, type ZSave, zCount, zIndex, zReindexIds } from '../zombies/zombies.ts';
import { restoreGrids, saveGridInputs } from './save-grid.ts';

// 2: buildings carry hpAtDone; 3: 20 Hz steps, previous-step poses; 4: packed projectiles; 5: no session fields in g;
// 6: soldier orders and kills, projectile owners; 7: the map spec in g, grids sized by it; 8: water and relief;
// 9: biome and weather; 10: the hero (g.hero, its soldier's def re-derived); 11: hero skills, talents, zombie
// stun / slow, the hero rng stream; 12: neutral camps, night, elites (zombie camp / rank columns), gear (g.loot,
// gear in g.hero.items), the loot rng stream; 13: legends on gear, the hero's embers and ward; 14: set pieces,
// the hero's guard; 15: forge materials (g.mats), gear upgrades; 16: heirlooms, g.legacy; 17: legacy talents (g.tree);
// 18: soul stones (g.stones, gear sockets); 19: cursed gear; 20: growth gear; 21: hero kinds, iron guard timers;
// 22: status effects (g.hero.st / stFull, zombie stunFull / slowFull); 23: projectile attack types (P.atk);
// 24: shop item stacks and use cooldowns (g.hero.counts / itemCd); 25: soldier order queues (queue / qn);
// 26: run statistics (RUN); 27: building rallyUnit; 28: soldier guard posts and tasks (postX / postZ / task); 29:
// income by source in RUN; 30: fog of war (vis, map spec fog); 31: skill autocast toggles (g.hero.auto); 32: garrison
// (building garN / gar* columns, soldier enter); 33: zombie burn status (burn / burnFull columns, burn rng stream);
// 34: sawmill tree stock (grid.cut); 35: fire cells (grid.fire), the fire rng stream; 36: smoke clouds; 37: building
// heat; 38: pending tree falls (crush); 39: building rubble heaps (building rubble, cell rubble);
// 40: wetness (g.wet); 41: soldier fatigue (tired / tiredAt); 42: projectile rock flag (P.rock); 43: snow depth G.snow;
// 44: tree regrow queue (regrow), the regrow rng stream; 45: hero 6-slot passive backpack (12 slots total);
// 46: removed smoke clouds and stealth shade zombies;
// 47: larger map sizes, dynamic camp spawn, forest density and customizable G.rules;
// 48: fireSpread, startRangers, campMul and heroXpMul in G.rules;
// 49: WC3 fun overhaul — removed anti-fun debuffs, added Blademaster, WC3 shop items/buffs, runes, tech,
// streaks, boss phases
// 50: player-chosen starting base (founded, campX, campZ), upgradable sawmills (Lv1–3) & coastal docks (Lv1–3)
// 51: structured RTS highland relief (ring/citadel/ridge), valley-facing 5 m ramps & 10 curated maps
// 52: manual click-to-pickup gear (G.hero.pickId), rebalanced hero XP & skills
// 53: frost knight hero (Frost Nova, Raise Ghouls, the runeblade, Death Aura, Frost Wyrm) & timed summons
// 54: regen and mana (unit defs' regen / mana / manaRegen, G.hero.mp), hero attributes
// 55: boon income (IN.boon) in RUN, put-down drops lose their lock (Drop.t), woken stragglers in winCheck
// 56: the auto-salvage choice (G.loot.auto)
// 57: AI state per faction (g.factions: brain memory, touches, the build deputy), the ai rng stream
// 58: frost knight summon growth (soul stacks)
// 59: fixed gear slots (weapon, offhand, helm, armour, legs, trinket), the consumable bar, shop gear as Gear.shop
// 61: the horde commander (g.factions[horde].horde, Z.sq, Spawn.sq) and the horde world rule; 62: factions
// (design/horde-buildings.md 2): per-faction g.wallet / income / popCap / out, building and soldier f, Z.f, territory
// bits per faction; 63: the shooter's faction on projectiles (P.f); 65: no rubble (cells, G.rules, buildings)
// 66: player / AI control, deputy scope, return setting and idle timers; 67: spawning pool
// research and permanent horde mutations
// 68: deputy levels, private gold, blueprints, site cursor and wave directions
// 69: hero delegation, choice preference and hero brain memory
// 70: last refill time of each camp
// 71: timed research, specializations, legion forge and melee gear; derived grids, random landmarks and horde tactics;
// commander, squads and delegated step count
// 72: optional allied faction and its economy, orders and brain memory
// 73: the horde remembers the enemy army it saw on each side (horde.army)
// 74: the L4 army push (army.push), late wall caps
// 75: the deputy's city plan phase (deputy.stage)
// 76: the horde plan phase (horde.stage)
// 87: pending weapon wave targets and the source of awakened arrows.
// 88: equipment automation settings, no dawn decrees or decree income.
// 89: free hero choice, new lumber and altar opening, no crafting orders.
// 90: rolling income, spending and refunds used by city planning.
// 93: siege support history and necromancer casting clock.
// 94: shared building levels, doctrine queues and catapult wind-up.
// 95: optional Iron Canyon guardian, per-target aura exposure and the barracks contract.
// 96: cap all presets and custom games at 768 cells per side.
// 97: remaining pursuit window for each zombie hit by Decay.
// 99: the crowned stag, and soldiers dazed, sundered or thrown.
// 100: the vast map includes the Thornwood camps and contracts.
// 101: separate hiring buildings and the crowned stag's pact.
// 102: special wave identities, cast clocks and marks.
// 103: paid colonies and their work orders.
// 104: connected defensive lines, repairs and reinforcement pacing.
// 105: reserved colony perimeter and scouting reports.
// 106: the deputy remembers a scouting party and its current destination.
// 107: hunting parties and provoked camp chiefs.
// 108: detachments returning for relief.
// 109: refinement levels past the tech cap, on both sides, and the storm of the hive.
// 110: the sunken court: its landmarks, its guards and their water.
// 111: the sky forge's war: its fighters, towers and every blow still to come.
// 112: the forge's halls and guards on the map, and the fall of its emperor.
// 113: hired machines. 114: the power grid and its machines.
// 116: the five calamities. 117: the arcane court. 119: solid things that dress the domains.
// 120: the towers of the arcane court.
// 121: the skills of the horde's elites and troops: wounds, silence, howls and leaps.
// 122: no blood forge, soul box or shop gear on Gear; no lookout or oil barrel.
// 123: per-kind boosts for the human army.
// 124: troop combat clocks, delayed blows and the occupant responsible for a garrison shot.
export const SAVE_VERSION = 124;

type SavedBuilding = Omit<Building, 'def' | 'st'> & { def: BuildingKey };
type SavedSoldier = Omit<Soldier, 'def'> & { def: UnitKey };

/** Plain data and typed arrays only: store it with IndexedDB or postMessage as is. */
export type Save = GameSnapshot<SavedSoldier[]>;
export interface GameSnapshot<Army> {
  v: number;
  g: Game;
  rng: number[];
  log: Recorded<Cmd>[];
  z: ZSave & { nextId: number };
  sol: { next: number; list: Army };
  bld: SavedBuilding[];
  projs: ProjSave;
  boss: typeof BOSS;
  run: Float64Array;
  flow: ReturnType<typeof saveGridInputs>;
  grid: {
    block: Uint8Array;
    cut: Uint16Array;
    fire: Uint8Array;
    terr: Uint8Array;
    rot: Float32Array;
  };
  vis: VisionSave;
  crush: Fall[];
  regrow: Stump[];
  court: CourtSave;
  sky: SkySave;
  arcane: ArcaneSave;
  calamity: CalamitySave;
}

/** Snapshot of the current game (between steps). */
export function saveGame(): Save {
  return captureGame(SOL.map((s) => ({ ...s, def: s.def.key })));
}

/** Checkpoints leave unscheduled stumps alone. A refresh borrows live objects only until the
 *  immediate postMessage, which clones them once. The host already owns the command log. */
export function captureGame<Army>(army: Army, mode: 'save' | 'handoff' | 'refresh' = 'save'): GameSnapshot<Army> {
  // Typed-array slices & Z/P/vision save() already return fresh copies: keep them out of structuredClone to avoid
  // expensive double-copying of multi-megabyte map grids on every save.
  const regrow = mode === 'save' ? regrowSave() : TREE_FELLS.queue; // before rngStates()
  const rest = {
    v: SAVE_VERSION,
    g: G,
    rng: rngStates(),
    log: mode === 'refresh' ? [] : [...CMD.log],
    sol: { next: SOL_IDS.next, list: army },
    bld: BLD.map(({ def, st: _st, ...b }) => ({ ...b, def: def.key })),
    boss: BOSS,
    crush: crushSave(),
    regrow,
    court: courtSave(),
    sky: skySave(),
    arcane: arcaneSave(),
    calamity: calamitySave(),
  };
  return {
    ...(mode === 'refresh' ? rest : structuredClone(rest)),
    run: RUN.slice(),
    flow: saveGridInputs(),
    grid: {
      block: gBlock.slice(),
      cut: gCut.slice(),
      fire: gFire.slice(),
      terr: terrData.slice(),
      rot: gRotBlock.slice(),
    },
    vis: visionSave(),
    z: { ...Z.save(), nextId: Z_IDS.next },
    projs: P.save(),
  };
}

function medicDefaults() {
  return { autoHeal: true, sanctified: false, healReady: 0 };
}
function restoreSoldiers(list: SavedSoldier[]): void {
  SOL.length = 0;
  for (const u of list) {
    const raw = UDEF[u.def];
    const def = raw.hero
      ? heroDef()
      : raw.summon
        ? ghoulDef(u.summonLv || 1)
        : rankedDef(raw, rankOf(u.kills), u.f, u.battle?.stacks);
    SOL.push({ ...medicDefaults(), ...u, def });
  }
}

/** Replaces the running game with `save`. Throws on a save from another version. The game takes over the save's
 *  objects (log, entity rows), so a caller that keeps or reuses `save` leaves `owned` unset and pays a clone; data
 *  just deserialized from IndexedDB passes `owned: true`. */
export function loadGame(save: Save, { owned = false }: { owned?: boolean } = {}): void {
  restoreGame(owned ? save : structuredClone(save), restoreSoldiers);
}

/** Restore an owned snapshot. Decode troops after the world and tech levels are in place. */
export function restoreGame<Army>(s: GameSnapshot<Army>, restore: (army: Army) => void, logged?: number): void {
  if (s.v !== SAVE_VERSION) throw new Error(`save version ${s.v}, expected ${SAVE_VERSION}`);
  useMap(s.g.map);
  Object.assign(G, s.g);
  restoreRim(s.grid.block);
  refreshMutations();
  CAMP.x = G.campX;
  CAMP.z = G.campZ;
  setRngStates(s.rng);
  if (logged === undefined) CMD.restore(s.log);
  else CMD.rewind(logged);
  EV.clear();
  noiseClear();
  Z.load(s.z);
  Z_IDS.next = s.z.nextId;
  zReindexIds();
  zIndex(); // the paused view can query the restored map before the next simulation step
  zCount();
  restore(s.sol.list);
  SOL_IDS.next = s.sol.next;
  indexSoldiers();
  solIndex();
  BLD.length = 0;
  for (const b of s.bld) {
    const def = oriented(b.def, b.cells.length > 1 && b.cells[1] !== b.cells[0] + 1);
    BLD.push({ ...b, def, st: levelStats(b.def, b.lv, b.f, def) });
  }
  P.load(s.projs);
  Object.assign(BOSS, s.boss);
  runReset(s.run);
  restoreGrids(s.flow, s.grid.block);
  gCut.set(s.grid.cut);
  gFire.set(s.grid.fire);
  const felled = new Set(trees.filter((t) => gBlock[t.c] !== CELL.tree).map((t) => t.c));
  TREE_FELLS.felled += felled.size; // layout now differs from generated: a new game must regenerate
  dropTrees(felled);
  terrData.set(s.grid.terr);
  gRotBlock.set(s.grid.rot);
  crushLoad(s.crush);
  regrowLoad(s.regrow);
  courtLoad(s.court);
  skyLoad(s.sky);
  arcaneLoad(s.arcane);
  calamityLoad(s.calamity);
  visionLoad(s.vis);
  prepareGuardRoutes();
  prepareMarch();
  LAYOUT.ver++;
  LAYOUT.terrVer++;
  LAYOUT.wallVer++;
}
