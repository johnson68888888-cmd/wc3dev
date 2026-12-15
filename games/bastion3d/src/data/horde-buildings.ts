// The horde's buildings (design/horde-buildings.md 4): nests (尸巢, the Horde King's is the main nest 主巢), bone-spike
// towers (骨刺塔) and spawning pools (孵化池), all of medium flesh armor and weak to fire; and its rot ground (腐土).
// Merged into data/buildings.ts's table, so they are ordinary buildings of the faction that lists them.

/** Building rows, merged into data/buildings.ts TABLE (the fields are BuildingDef's). */
export const HORDE_TABLE = {
  hive: {
    name: '主巢',
    sight: 14,
    w: 6,
    hp: 4500,
    gold: 0,
    wood: 0,
    essence: 0,
    bt: 45,
    terr: 16,
    h: 6.5,
    ie: 4,
    seed: true,
    alarm: 20,
    armorType: 'medium',
    armor: 5,
    flammable: 0.6,
    burnPct: 0.01,
    lair: true,
    note: '尸王的巢。每 5 秒产 4 尸能，周围长腐土。被摧毁时尸王立刻出巢冲锋。',
  },
  nest: {
    name: '尸巢',
    sight: 12,
    w: 5,
    hp: 3000,
    gold: 0,
    wood: 0,
    essence: 200,
    bt: 45,
    terr: 16,
    h: 5,
    ie: 4,
    seed: true,
    alarm: 20,
    foeGap: 45,
    siteHp: 0.3,
    armorType: 'medium',
    armor: 5,
    flammable: 0.6,
    burnPct: 0.01,
    note: '尸潮的据点。每 5 秒产 4 尸能，周围长腐土，旁边睡着守卫。所有尸巢被毁即提前获胜。',
  },
  spike: {
    name: '骨刺塔',
    sight: 18,
    w: 2,
    hp: 900,
    gold: 0,
    wood: 0,
    essence: 60,
    bt: 20,
    terr: 0,
    h: 5,
    range: 16,
    dmg: 32,
    rate: 1.5,
    atkType: 'pierce',
    alarm: 20,
    foeGap: 40,
    siteHp: 0.3,
    armorType: 'medium',
    armor: 2,
    flammable: 0.6,
    burnPct: 0.01,
    note: '只守尸巢。受击时唤醒并召回 20 米内的守卫。',
  },
  pool: {
    name: '孵化池',
    sight: 10,
    w: 4,
    hp: 1200,
    gold: 0,
    wood: 0,
    essence: 100,
    bt: 30,
    terr: 0,
    h: 2,
    siteHp: 0.3,
    armorType: 'medium',
    armor: 3,
    flammable: 0.6,
    burnPct: 0.01,
    note: '研究变异：它所在尸巢出的怪里，对应特殊僵尸更多。',
  },
} as const;

/** Rot ground (腐土): the claim of a nest grows `grow` m/s up to its terr radius and, once it falls, shrinks to nothing
 *  over `recede` s; fire on a rot cell burns it back for `burnBlock` s. The horde's crowd heals `heal` of its max hp
 *  per s on it; its buildings with no claim of their own (towers, pools) lose `decay` of theirs per s off it. Claims
 *  are redrawn every `tick` s. */
export const ROT = { grow: 1, recede: 30, burnBlock: 10, heal: 0.01, decay: 0.03, tick: 1 } as const;

/** The nests a game starts with (a hive and `start` nests, free): centres from `near` of the way out to `edge` m in
 *  from the map edge, `spacing` m apart and `campGap` m from camps and landmarks (the hive the farthest from the
 *  command center); each sleeps `guards` zombies (type names of data/zombies.ts) `guardR` m around it. At most `max`
 *  nests stand at once, the hive included. */
export const NESTS = {
  start: 2,
  max: 5,
  near: 0.5,
  edge: 14,
  spacing: 40,
  campGap: 34,
  tries: 400,
  guards: ['walker', 'walker', 'walker', 'walker', 'runner', 'runner', 'fat'],
  guardR: [4, 9],
} as const;
