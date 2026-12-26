// Game state shared by every sim module: resources, wave clock, win / lose flags; no sim imports (a leaf).
import { hypot } from '@wc3dev/core';
import { freshFactions } from '../ai/faction-state.ts';
import type { FurnaceState } from '../caldera/state.ts';
import { FACTIONS, RES_KEYS, type ResKey } from '../data/factions.ts';
import { MAT_KEYS, type MatKey } from '../data/forge.ts';
import { ECO_TICK, START } from '../data/game.ts';
import { HERO, HERO_KINDS, HERO_TOTAL_SLOTS, HEROES, type HeroKind, type HeroKindDef } from '../data/hero.ts';
import { ITEM_CD_GROUPS, type ItemCdGroup, type ItemKey } from '../data/items.ts';
import type { TreeLevels } from '../data/legacy.ts';
import { DEFAULT_MAP, type MapSpec } from '../data/map.ts';
import { LAYER_RULE } from '../data/map-layer.ts';
import { NIGHT } from '../data/night.ts';
import type { Branch, TechKey } from '../data/research.ts';
import { campaignRules, DEFAULT_RULES, firstWaveSeconds, type GameRules } from '../data/rules.ts';
import type { RuneKey } from '../data/runes.ts';
import { freshSiege } from '../data/siege.ts';
import { SKILL_KEYS, type SkillKey } from '../data/skills.ts';
import { HERO_STATUS, type HeroStatusKey } from '../data/status.ts';
import { DOCTRINE_FX, type Doctrine, type Project, type ResearchKey } from '../data/studies.ts';
import { TRIAL_RULES, type TrialRule } from '../data/trials.ts';
import { WEATHER_SIM } from '../data/weather-sim.ts';
import type { Gear } from '../gear/gear.ts';
import type { RelicZone } from '../heroes/relic-fields.ts';
import { freshScn, WX } from '../scenario/scn-state.ts';
import type { StagState } from '../thornwood/stag-state.ts';
import { freshUnsealed } from '../unsealed/state.ts';
import type { ZType } from '../zombies/zombies.ts';
import { E, EV } from './events.ts';
import { HUMAN, SUPPORT_F } from './faction.ts';
import type { BuildingId, DropId, ZombieId } from './ids.ts';
import { freshLoot } from './loot-state.ts';
import { freshFronts } from './weapon-fronts.ts';

/** A queued wave zombie: map side 0..3, type, spawn time, rank (ELITE or a purchased ram, 0: none), its wave; `sq`
 *  the horde commander's squad slot + 1, `at` the nest (building id) it comes out of instead of a side. */
type Spawn = {
  side: number;
  type: ZType;
  t: number;
  elite: number;
  wave: number;
  sq?: number;
  at?: number;
};
/** A burning patch: center, radius, damage per tick, s left, s to the next tick. */
interface FlareZone {
  x: number;
  z: number;
  r: number;
  dmg: number;
  left: number;
  next: number;
}
/** A delayed aftershock stomp echo (iron guard perk). */
interface EchoStomp {
  x: number;
  z: number;
  r: number;
  dmg: number;
  stun: number;
  burn: number;
  left: number;
}
/** A neutral camp (camps.ts): centre, tier index in CAMPS.tiers, guards still alive (0: cleared). */
interface Camp {
  /** Stable id of a map boss. A wound commits this individual to the next assault. */
  chief?: import('./ids.ts').ZombieId;
  provoked?: number;
  wild?: import('../data/frontier.ts').Wildlife;
  hall?: import('../data/hall-posts.ts').HallSite;
  x: number;
  z: number;
  tier: number;
  left: number;
  /** Sim time of the last refill (0 until the original guards are replaced). */
  refilledAt: number;
}
/** A glowing WC3 field rune on the map (runes.ts). */
export interface Rune {
  id: number;
  kind: RuneKey;
  x: number;
  z: number;
}
/** An item on the ground (loot.ts): id, place, when it fell or last flew, the gear; `lock` when the hero put it
 *  down (safe from eviction for LOOT.lockT s after `t`). */
export interface Drop {
  id: DropId;
  x: number;
  z: number;
  t: number;
  gear: Gear;
  lock: boolean;
}
const freshUpgrades = (): Record<HeroKind, number[]> =>
  Object.fromEntries(HERO_KINDS.map((k) => [k, Array<number>(HERO.slots).fill(0)])) as Record<HeroKind, number[]>;
const heroStatus = () => Object.fromEntries(HERO_STATUS.map((k) => [k, 0])) as Record<HeroStatusKey, number>;
/** The hero across lives (hero.ts): kind, level, xp and items stay when it falls; `slot` is its SOL index while
 *  alive. */
function freshHero() {
  const kind: HeroKind = HERO_KINDS[0];
  return {
    /** set by the altar's first summon (hero.ts heroSpawned) */
    kind,
    level: 1,
    xp: 0,
    /** mana now (max: the hero's def.mana; regen.ts, hero-skills.ts) */
    mp: 0,
    upgrades: freshUpgrades(),
    fronts: freshFronts(kind),
    items: Array<ItemKey | Gear | null>(HERO_TOTAL_SLOTS).fill(null),
    /** how many of the shop item in each slot (0 for gear and empty slots) */
    counts: Array<number>(HERO_TOTAL_SLOTS).fill(0),
    /** s left of each item use-cooldown group (hero.ts itemStep) */
    itemCd: Object.fromEntries(ITEM_CD_GROUPS.map((k) => [k, 0])) as Record<ItemCdGroup, number>,
    /** summoned at least once (then the altar revives it, cheaper) */
    summoned: false,
    slot: -1,
    /** where it stands, for kill xp (zombies.ts) */
    x: 0,
    z: 0,
    /** ground drop id the player explicitly ordered the hero to pick up (0 = none; pickup.ts) */
    pickId: 0 as DropId | 0,
    /** skill levels and cooldowns s (hero-skills.ts) */
    skills: Object.fromEntries(SKILL_KEYS.map((k) => [k, 0])) as Record<SkillKey, number>,
    cd: Object.fromEntries(SKILL_KEYS.map((k) => [k, 0])) as Record<SkillKey, number>,
    /** autocast toggles (hero-autocast.ts) */
    auto: Object.fromEntries(SKILL_KEYS.map((k) => [k, false])) as Record<SkillKey, boolean>,
    /** the pick per talent tier of the kind (data/hero.ts HEROES), -1 while not picked */
    talents: HEROES[kind].talents.map(() => -1),
    zones: [] as FlareZone[],
    embers: [] as FlareZone[],
    echoes: [] as EchoStomp[],
    /** s until next bladestorm spin tick / thorns pulse / death-decay pulse */
    fields: [] as RelicZone[],
    stormBonus: 0,
    stormNext: 0,
    thornsNext: 0,
    decayNext: 0,
    /** active Frost Wyrm ultimate summon (lich-skills.ts; left <= 0: inactive) */
    wyrm: { left: 0, full: 0, x: 0, z: 0, px: 0, pz: 0, yaw: 0, pyaw: 0, cd: 0, breathT: 9, tx: 0, tz: 0, lv: 0 },
    /** souls the frost knight's Ghouls and Wyrm reaped this game (summon-souls.ts) */
    souls: 0,
    /** s left of each hero status (data/status.ts), and the time it was last set to (status.ts) */
    st: heroStatus(),
    stFull: heroStatus(),
    /** soldiers near the hero have the wall guards' armor (set wall, three pieces; set-step.ts) */
    guard: false,
  };
}
/** night.ts: night now; dawn at this time (0: not set); the wave whose night it is */
const freshNight = () => ({ night: false, dawnAt: 0, nightWave: 0 });
const freshProgress = (rules: GameRules, diff: number) => ({
  runes: [] as Rune[],
  runeNext: 1,
  tech: { weapon: 0, armor: 0, fort: 0 } as Record<TechKey, number>,
  spec: {} as Partial<Record<TechKey, Branch>>,
  contained: {} as Record<number, boolean>,
  doctrines: {} as Partial<Record<Doctrine, true>>,
  projects: {} as Partial<Record<Project, number>>,
  research: [] as { id: BuildingId; key: ResearchKey; seconds?: number; pick?: Branch; end: number }[],
  legion: { points: 0, dmg: 0, speed: 0 },
  unitBoosts: {} as import('../data/unit-boost.ts').UnitBoosts,
  streak: 0,
  streakT: 0,
  streakTier: -1,
  /** AI state per faction: brain memory, the player's build deputy, the horde commander (ai/faction-state.ts) */
  factions: freshFactions(rules, diff),
});
const freshWave = () => ({
  siege: freshSiege(),
  spawnQ: [] as Spawn[],
  cohorts: {} as Record<number, import('../data/legion.ts').HostState>,
  sideCells: [] as number[][],
  bossId: -1 as ZombieId | -1,
  bossDead: false,
  finalSpawned: false,
  bossSpawnT: 0,
  bossSide: 0,
  waveLeft: 0,
});
/** Neutral camps, the calamities, and the map's layer state: landmarks, events, blood moon, weather (scenario/). */
function freshWild() {
  return {
    camps: [] as Camp[],
    unsealed: freshUnsealed(),
    scn: freshScn(),
    furnace: null as FurnaceState | null,
    stag: null as StagState | null,
  };
}
/** A faction's resources (every key; its registry row says which it uses). */
export type Wallet = Record<ResKey, number>;
const emptyWallet = (): Wallet => Object.fromEntries(RES_KEYS.map((k) => [k, 0])) as Wallet;
/** Per faction (data/factions.ts): out of the game (sim/outcome.ts), its last keys of a 'fallen' rule with `boss` fell
 *  while the boss was out (it is out once the boss is down too), resources in hand (the human's start with the
 *  starting gold and wood), income per economy tick, population room. */
function freshSides(rules: GameRules) {
  const wallet = FACTIONS.map(emptyWallet);
  wallet[HUMAN].gold = rules.startGold ?? START.gold;
  wallet[HUMAN].wood = rules.startWood ?? START.wood;
  if (rules.allies) Object.assign(wallet[SUPPORT_F], wallet[HUMAN]);
  return {
    out: FACTIONS.map((_, f) => f === SUPPORT_F && !rules.allies),
    fellAll: FACTIONS.map(() => false),
    wallet,
    income: FACTIONS.map(emptyWallet),
    popCap: FACTIONS.map(() => 0),
  };
}
/** Everything a new game resets. */
export function freshState(diff: number, seed: number, map: MapSpec, input: GameRules = DEFAULT_RULES) {
  const rules = campaignRules({ ...input }, diff);
  return {
    over: false,
    won: false,
    /** true once the command centre has been placed (false during open-map base selection on spawn === 'pick') */
    founded: map.spawn !== 'pick',
    /** command centre / camp world coordinates (saved so player-chosen bases reload at the exact spot) */
    campX: 0,
    campZ: 0,
    time: 0,
    step: 0,
    seed,
    diff,
    /** the map this game is played on (grid.ts genMap) */
    map: { ...map } as MapSpec,
    /** customizable ARK-style match rules (data/rules.ts) */
    rules,
    ...freshSides(rules),
    ecoT: ECO_TICK as number,
    dirtyEco: true,
    wave: 0,
    nextWave: firstWaveSeconds(rules),
    kills: 0,
    deaths: 0,
    infected: 0,
    /** 0..1 wetness from rain / snow, and snow depth that slows walking (wetness.ts, slope-speed.ts) */
    wet: 0,
    snow: 0,
    warned: false,
    ...freshWave(),
    hero: freshHero(),
    ...freshWild(),
    loot: freshLoot(),
    /** the legacy start command ran (legacy-gear.ts); the legacy talent levels it brought */
    legacy: false,
    tree: {} as TreeLevels,
    /** the trial level this game is played at (data/trials.ts; 0: none), from the start command */
    trial: 0,
    /** forge materials (forge.ts, data/forge.ts) */
    mats: Object.fromEntries(MAT_KEYS.map((k) => [k, 0])) as Record<MatKey, number>,
    /** army-wide timed buffs from scrolls and field runes (item-use.ts, runes.ts) */
    buffs: { haste: 0, hasteFull: 0, dmg2x: 0, dmg2xFull: 0 },
    ...freshProgress(rules, diff),
    ...freshNight(),
  };
}
/** The game's own state (saved, hashed, reset by newGame); freshState's literal is the type. */
export type Game = ReturnType<typeof freshState>;
export const G: Game = freshState(1, 1, DEFAULT_MAP);
/** Faction f's wallet. */
export const wallet = (f: number): Wallet => G.wallet[f];
/** Dev cheat `god` (dev-cheats.ts): soldiers and buildings take no damage. Not saved; newGame clears it. */
export const DEV = { god: false };
/** Starts the next wave now (the warning is skipped). */
export function callWaveNow(): void {
  if ((!G.rules.endless && G.wave >= G.rules.waves) || G.over) return;
  G.nextWave = G.time;
  G.warned = true;
}
/** The hero's kind: its unit, skills, talents, artifact (data/hero.ts). */
export const heroKindDef = (): HeroKindDef => HEROES[G.hero.kind];
/** A zombie of full health `hp` died at (x, z): the living hero within xpRange earns xp from it. */
export function heroXp(x: number, z: number, hp: number): void {
  const h = G.hero;
  if (h.slot < 0 || h.level >= HERO.maxLevel || hypot(x - h.x, z - h.z) > HERO.xpRange) return;
  h.xp += Math.round(hp * HERO.xpPerHp * G.rules.heroXpMul);
}
export const ruleOn = (k: TrialRule): boolean => G.trial >= TRIAL_RULES[k].at;
/** Soldiers' and towers' target range factor: sight shrinks in rain and fog and at night, more on a dark trial. */
export function sight(faction: number = HUMAN): number {
  const w = WEATHER_SIM[G.map.weather].sight * (G.scn.wx === WX.blizzard ? LAYER_RULE.blizSight : 1);
  const night = faction === HUMAN && G.doctrines.beacon ? DOCTRINE_FX.beacon.sight : NIGHT.sight;
  return G.night ? w * night * (ruleOn('dark') ? TRIAL_RULES.dark.mul : 1) : w;
}
/** Zombies' walking speed factor (rain, snow, a map's blood moon and blizzard). */
export const zombieSpd = (): number =>
  WEATHER_SIM[G.map.weather].zSpd * (1 + G.scn.surge) * (G.scn.wx === WX.blizzard ? LAYER_RULE.blizZSpd : 1);
/** Zombies' sight factor. */
export const zombieSee = (): number => WEATHER_SIM[G.map.weather].zSee;
/** Soldiers' walking speed factor (snow). */
export const soldierSpd = (): number => WEATHER_SIM[G.map.weather].sSpd;
export function gameOver(win: boolean): void {
  if (G.over) return;
  G.over = true;
  G.won = win;
  EV.emit(E.gameOver, 0, 0, 0, win ? 1 : 0);
}
