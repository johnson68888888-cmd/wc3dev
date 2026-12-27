// Simulation events: sim code emits numbers here; present.ts turns them into effects, sounds and messages.
import { createEvents } from '@wc3dev/core';

/** Event kinds. Payload per kind: (x, y, z, v, id); unused fields are 0; y is above the ground. */
export const E = {
  /** x, z, v = rank, id = zombie type */
  zombieWake: 1,
  /** x, y = hit height, z, v = damage, id = hitId(zombie id, zombie type) */
  zombieHit: 2,
  /** x, z, v = rank or negative legion slot, id = zombie type */
  zombieDie: 3,
  /** x, z, v = fatal, id = unit kind index */
  soldierHit: 4,
  /** x, z: a fallen soldier rose as a walker */
  soldierRise: 5,
  /** x, y, z = muzzle, v = yaw, id = unit kind + 1 or a negative projectile source */
  sniperShot: 6,
  /** id = unit kind index in UDEF, v = 1 on revival. */
  trained: 7,
  /** v = arrow scale, id = unit kind + 1 or a negative projectile source */
  projFired: 8,
  /** x, z, v = splash radius, id = SPLASH_KIND */
  splash: 9,
  /** id = building id (construction started) */
  placed: 10,
  /** id = building id, v = damage, y = 1 for an attack, 0 for fire or lightning */
  bldHit: 11,
  /** id = building id, y = 1 for a direct attack, 0 for environmental damage */
  bldDestroyed: 12,
  /** id = building id (one upgrade level, or one wall segment) */
  upgraded: 13,
  /** v = segments / buildings done, id = how many were asked (v < id: ran out of money) */
  wallsUpgraded: 14,
  /** x, z = first paid repair, v = count, id = requested count. */
  repairsStarted: 15,
  /** v = wave number (1-based), x = zombie count, id = bitmask of sides (bit 0 east .. 3 north) */
  waveStart: 16,
  /** v = number of the coming wave */
  waveWarn: 17,
  bossSpawn: 18,
  /** x,z = king's impact point. v = 1 on collision after a charge, 0 for the planted slam. */
  bossImpact: 19,
  bossRoar: 20,
  bossDie: 21,
  /** v = 1 win, 0 loss */
  gameOver: 22,
  /** id = building id (torn down by the player) */
  demolished: 23,
  /** x, z, v = the hero's new level */
  heroLevel: 24,
  /** x, z: the hero fell (the altar can revive it) */
  heroFell: 25,
  /** x, z, v = health restored. id = priest slot + 1 for a field heal. */
  heroHeal: 26,
  /** v = the item index in IDEF order: bought (id 1) or sold (id 0) */
  itemTrade: 27,
  /** x, z = pierce: the line's end (it starts at the hero), flare: its point, dawn: the hero; v = skill level,
   *  id = skill index in SKILL_KEYS */
  heroCast: 28,
  /** x, z = the hero, v = the skill's new level, id = skill index in SKILL_KEYS */
  heroLearn: 29,
  /** x, z = the hero, v = pick (0 / 1), id = talent tier, y = 1 for the AI */
  talentPick: 30,
  /** x, z, v = radius: a flare patch burns (once per tick) */
  flareBurn: 31,
  /** x, y = hit height, z, v = damage, id = hitId(zombie id, zombie type): a critical shot (instead of zombieHit) */
  zombieCrit: 32,
  /** x, y = height, z: a soldier evaded a zombie's blow, or a zombie a shot */
  evaded: 33,
  /** x, z = where it lies, v = quality, id = drop id: gear fell to the ground (loot.ts) */
  itemDrop: 34,
  /** x, z, v = quality, id = the inventory slot it went into: the hero picked it up */
  itemPick: 35,
  /** x, z = its centre, v = gold, id = camp index in G.camps: a neutral camp was cleared */
  campCleared: 36,
  /** x, z, v = gold bounty, id = elite kind (data/night.ts ELITE) */
  eliteDie: 37,
  /** v = the coming wave's number: night falls */
  nightFall: 38,
  /** dawn: the night is over */
  dawn: 39,
  /** x, z: a champion (data/night.ts ELITE[2]) joined the wave */
  champion: 40,
  /** v = how many sleeping zombies woke: the final wave's all-out assault */
  finalAssault: 41,
  /** v = gold received, id = quality: the hero sold gear */
  gearSold: 43,
  /** x, y = hit height, z, v = jump (0: the struck zombie it starts from): chain lightning reached a zombie */
  chain: 44,
  /** x, z, v = radius: a corpse burst (legend corpse) */
  corpseBurst: 45,
  /** x, z = the hero, v = the gear's quality: gear salvaged at a forge */
  salvaged: 46,
  /**
   * x, z = the hero, y = 1: the weapon awakened with it, v = the gear's upgrade level now, id = 0 failed / 1 + the
   * hero's 战力 gained when it held
   */
  gearUp: 47,
  /** x, z = the hero, v = the gear's quality: an affix rerolled */
  gearReroll: 48,
  /** x, z = where, id = stone index in JEWEL_KEYS: a jewel went into the stock */
  stoneGot: 49,
  /** x, z = the hero, id = stone index in JEWEL_KEYS (-1: socket emptied): a socket turned */
  socketed: 50,
  /** x, z = the hero, id = inventory slot: growth gear reached its cap and awakened */
  awakened: 52,
  /** x, z = the hero, id = inventory slot: the hero's artifact crafted at an altar */
  artMade: 53,
  /** x, z = center, v = radius, id = CLEAVE_KIND. A skill can cleave a patch of ground without striking a foe. */
  cleave: 55,
  /** x, z = the tree's cell centre, v = fall angle, id = cell index: a tree was felled (grid.ts fellTree) */
  treeFelled: 56,
  /** x, z = the tree's cell centre, v = seconds it will burn, id = cell index: a tree caught fire (fire-spread.ts) */
  treeIgnited: 57,
  /** x, z = the noise, v = sleepers it alarmed, id = camp index in G.camps: gunfire woke a camp's guards */
  noiseWake: 58,
  /** x, z = the soldier, v = its new rank (1-based, data/units.ts RANKS), id = its soldier id */
  promoted: 59,
  /** x, z = the struck tree's cell centre or the rod building's centre: lightning hit (lightning-strike.ts) */
  lightning: 60,
  /**
   * x, z = the tree's cell centre, id = cell index: soldiers beat out a burning tree, it stands unburnt (fire-fight.ts)
   */
  treeDoused: 61,
  /** x, z = where a witch called a corpse up again (witch.ts) */
  deadRise: 131,
  /** x, z = where it died, v = burst radius, id = 1 if it was burning, 2 a stone breaker: a bloater burst (bloat.ts) */
  bloatBurst: 62,
  /** x, z = the sawmill, id = building id: its wood ran out (once per sawmill, game.ts sawDeplete) */
  sawDry: 63,
  /** x, z = the tree's cell centre, id = cell index, v = seconds until it is full-grown (> 0: a sapling sprouted),
   *  0 = full-grown, -1 = the sapling was lost: a felled tree regrows (tree-regrow.ts) */
  treeRegrow: 64,
  /** x, z = rune position, id = rune index in RUNE_KEYS (runes.ts) */
  runePick: 67,
  /** x, z = research building, v = new tech level, id = tech index in TECH_KEYS (research.ts) */
  techUp: 68,
  /** x, z = boss position, v = new phase (2 or 3) (boss.ts) */
  bossPhase: 69,
  /** x, z = boss position, v = nova radius (boss.ts) */
  bossNova: 70,
  /** v = kill streak count, id = tier index in STREAK_TIERS (tech-bonuses.ts) */
  streakTier: 71,
  /** x, z = frozen zombie, v = frost splash radius: the runeblade passive triggered (lich-skills.ts) */
  frostBite: 72,
  /** x, z = breath target, y = wyrm altitude, v = splash radius: Frost Wyrm breath hit (lich-skills.ts) */
  wyrmBreath: 73,
  /** x, z = ghoul pos, v = 1 summoned / 0 expired: allied undead summon materialised or dissolved */
  summonPoof: 74,
  /** x, z = where it lay or fell, v = the gear's quality, id = how (reclaim.ts MELT): gear salvaged off the ground */
  lootMelt: 75,
  /** x, z = struck zombie: a Ghoul's chilling claw landed (lich-skills.ts) */
  ghoulClaw: 76,
  /** x, z = where a Ghoul fell or ran out, v = burst radius: its frost burst (lich-skills.ts) */
  ghoulBurst: 77,
  /** x, z = the frost knight, v = soul stacks now: a new 魂火 stack (summon-souls.ts) */
  soulStack: 78,
  /** x, z = the landmark, id = its index in the map layer: we captured it (scenario/sites.ts) */
  siteTaken: 79,
  /** x, z = the landmark, id = its index: the horde took it back (scenario/sites.ts) */
  siteLost: 80,
  /** x, y, z = the struck zombie, v = the tower's landmark index: a held tower's bolt (scenario/sites.ts) */
  siteShot: 81,
  /** x, z = the trap, id = its landmark index: a held trap dropped its rocks (scenario/sites.ts) */
  rockfall: 82,
  /** x, z = the cache, v = gold found, id = its landmark index: a treasure opened (scenario/sites.ts) */
  cacheOpen: 83,
  /** v = 1 good / 0 warning, id = trigger * 16 + action: a map message (scenario/triggers.ts) */
  mapSay: 84,
  /** x, z = the zone's centre, v = 1 on / 0 off, id = zone index: a map zone switched (scenario/triggers.ts) */
  zoneSwitch: 85,
  /** v = 0 blood moon, 1 storm, 2 blizzard, -1 cleared at dawn: the map's sky changed (scenario/triggers.ts) */
  mapSky: 86,
  /** x, z = where the squad stood, v = its side (DIRS4), id = zombies in it: a commander's squad charges
   *  (ai/horde-cmd.ts) */
  hordeCharge: 87,
  /** x, z = a new nest's spot, v = its bearing from the command center (atan2(dz, dx) * 1000), id = the nest the rot
   *  lane grows from: the horde's rot starts spreading toward a new nest (ai/horde-cmd.ts) */
  rotSpread: 88,
  /** v = count, id = building id or -(unit kind + 1), mixed groups use y = 1 */
  takeover: 89,
  /** v = essence from a kill at x, z. */
  hordeFed: 90,
  /** id = completed mutation (MUTATION_KEYS index). */
  mutated: 91,
  /** id = hero kind the AI chose at the altar. */
  heroChoice: 92,
  /** v = situation, id = most threatened side */
  situation: 93,
  /** x,z = actual contact, y = yaw, v = attacker scale, id = rank. */
  rankStrike: 94,
  /** x,z = fist contact, v = outer rim of the delayed shock. */
  bossEcho: 95,
  /** x,y,z = contact, v = shooter id, id = shooter slot. */
  shortShot: 96,
  /** World endpoints, id = RAY. Start v = target zombie id or -1. End v = in-step travel seconds. */
  rayStart: 97,
  rayEnd: 98,
  /** x,z = victim, y = direction, v = distance to caster, id = canticle. */
  fatherStrike: 99,
  /** The Hell successor rises from the fallen king, enrages at half health and falls. */
  fatherRise: 100,
  fatherFury: 101,
  fatherFall: 102,
  /** Legendary cast at x,z with radius v, effect id. */
  relic: 103,
  /** Origin, yaw, initial radius and signed hero index (negative on critical hits). */
  forgeWave: 105,
  /** Secondary contact at x,z, with direction v and hero index id. */
  forgeContact: 106,
  /** Adjacent launch and impact records preserve even point-blank arrows. */
  sunOrigin: 107,
  sunImpact: 108,
  acidLand: 109,
  mutationStart: 110,
  /** The crowned stag at x,z begins skill id (its index in STAG_CASTS), and brings it out of the ground. */
  stagWarn: 111,
  stagStrike: 112,
  /** id = building id, v = serial, y = zombie id on exit. */
  jobStart: 113,
  jobCancel: 114,
  unitExit: 115,
  /** id = recycler receiving bone or portal transferring reinforcements. */
  siteFed: 116,
  /** x, z = the zombie that beat on the iron guard's ring of shields (shield-wall.ts) */
  shieldHit: 117,
  /** Live scout report. y = progress, v = stage, id = building. */
  sighting: 118,
  /** v = tower projectile kind, id = firing building. Includes intercepted shots. */
  fortContact: 119,
  /** The wild emperor of the sky forge fell for good, once a match (sky/legacy.ts). x, z = where. */
  emperorFell: 120,
  /**
   * The seal of the five calamities broke: v = 1 the emperor fell, 2 the father turned time back (unsealed/seal.ts).
   */
  sealBroken: 121,
  /** x, z = a nest that breaks out of the ground, v = its kind (KINDS index), id = building id. */
  cradleRose: 122,
  /** x, z = a nest that sinks back, v = its kind, id = gold for whoever tore it down (-1: nobody did). */
  cradleSank: 123,
  /** v = seconds until the first of them comes out, id = bits of their kinds (KINDS index). */
  calamityDue: 124,
  /** x, z = where it comes out, v = its kind, id = its number in the fight. */
  calamityBorn: 125,
  /** x, z, v = its kind: it takes on its second form. */
  calamityWoke: 126,
  /** x, z, v = its kind, id = gold: it fell. */
  calamityFell: 127,
  /** id = bits of the kinds that set out together. */
  calamityMarch: 128,
  /** x, z = the father, v = 0 he kneels and time gathers, 1 the ground opens, 2 he is dust. */
  fatherRewind: 129,
  /** x, z = the middle of a neutral domain won whole, v = the gold it paid, id = its row in DOMAINS. */
  domainWon: 130,
  /** x, z and v = centre and radius in metres captured when a soldier prepared a strike. */
  troopBurst: 132,
  /** A construction site finished by work, never the prebuilt town. id = building id. */
  built: 133,
  /** A melee weapon connected. v = critical hit, id = unit kind index. */
  unitBlow: 134,
  /** The father's attack clock reached the spoken warning (0) or the lift of the bell (1). */
  knellWindup: 135,
  /** x,z = actual impact. y = move index, v = strike index, id = legion slot. */
  hostContact: 136,
  /** Successful additions (v = 1) and cancellations (v = 0) at a training building, id = building id. */
  trainingQueue: 137,
  /** A soldier entered (1) or one or more left (0) a garrison at building id. */
  garrison: 138,
  /** v and id mark an actual gold or wood deposit on the local economy tick. */
  income: 139,
  /** A plain attack reached its contact frame. v = rank, id = zombie type. */
  zombieBlow: 140,
  /** The king begins an action at x,z. id indexes KING_MOVE. */
  kingMove: 141,
} as const;

/** zombieHit / zombieCrit id: the struck zombie's id and type in one int (the zombie may be gone by the view). */
const HIT_TYPES = 8;
export const CLEAVE_KIND = { swing: 0, storm: 1, wind: 2, dash: 3, aftershock: 4, thorns: 5, wave: 6 } as const;
export const KING_MOVE = { lift: 0, charge: 1, summon: 2 } as const;
export const SPLASH_KIND = { stone: 0, oil: 1, frost: 2 } as const;
export const hitId = (zid: number, type: number, side = false): number => (2 * zid + Number(side)) * HIT_TYPES + type;
export const sideHit = (id: number): boolean => !!(Math.floor(id / HIT_TYPES) & 1);
export const hitType = (id: number): number => id % HIT_TYPES;
export const hitTarget = (id: number): number => Math.floor(id / (2 * HIT_TYPES));

/** Cleared at the start of every sim step; the presenter drains it after the step. */
export const EV = createEvents(1024);
