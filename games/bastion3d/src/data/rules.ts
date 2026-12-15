// Customizable ARK-style world & match rules: wave count/duration, resources, tree yield, territory expansion,
// rubble rebuild policy, build speed, zombie health and loot rate. Plain serializable values (saved, replayed, hashed).
import { FIRST_WAVE, START, START_RANGERS, WAVE_GAP, WAVES } from './game.ts';
import { RUBBLE_LIFE } from './rubble.ts';

/**
 * What happens to a destroyed building's footprint: immediate rebuild, short/normal rubble delay, or permanent ruin.
 */
export type RubbleMode = 'off' | 'short' | 'normal' | 'permanent';
/** Forest and building fire spread policy: off (no spread), low (slowed), or normal. */
export type FireSpreadMode = 'off' | 'low' | 'normal';
/** Who sends the horde: by difficulty (commander from 困难 up, nests too from 噩梦), always fixed waves, always the
 *  commander, or the whole faction (the commander and its nests, design/horde-buildings.md). */
export type HordeMode = 'auto' | 'off' | 'commander' | 'full';

export interface GameRules {
  /** Total waves including the final boss assault (5..15). */
  readonly waves: number;
  /** Seconds before wave 1 arrives (prep time). */
  readonly firstWave: number;
  /** Seconds between subsequent waves. */
  readonly waveGap: number;
  /** Multiplier on night duration (0.5..2). */
  readonly nightLen: number;
  /** Wood stored per tree; 0 = infinite trees (sawmills never deplete forests). */
  readonly woodPerTree: number;
  /** Starting gold and wood. */
  readonly startGold: number;
  readonly startWood: number;
  /** Multiplier on economy tick gold & wood income. */
  readonly incomeMul: number;
  /** Multiplier on building territory radius; 0 = build anywhere on flat free land. */
  readonly terrMul: number;
  /** Whether ruined buildings block rebuilding on the spot. */
  readonly rubble: RubbleMode;
  /** Multiplier on building construction and unit training speed. */
  readonly buildSpeed: number;
  /** Forest and building fire spread intensity. */
  readonly fireSpread: FireSpreadMode;
  /** Starting ranger squad size around the command centre (2..8). */
  readonly startRangers: number;
  /** Multiplier on neutral camp count across the map. */
  readonly campMul: number;
  /** Multiplier on hero kill XP gain. */
  readonly heroXpMul: number;
  /** Multiplier on all zombie max HP. */
  readonly zombieHp: number;
  /** Multiplier on gear drop chance. */
  readonly lootRate: number;
  /** Who sends the horde (design/faction-ai.md 6.3). */
  readonly horde: HordeMode;
}

/** Maximum waves supported by RUN leak statistics slots. */
export const MAX_WAVES = 15;

/** Baseline rules matching the classic hardcoded constants (keeps unit tests and standard mode identical). */
export const DEFAULT_RULES: Readonly<GameRules> = {
  waves: WAVES,
  firstWave: FIRST_WAVE,
  waveGap: WAVE_GAP,
  nightLen: 1,
  woodPerTree: 0,
  startGold: START.gold,
  startWood: START.wood,
  incomeMul: 1,
  terrMul: 1,
  rubble: 'off',
  buildSpeed: 1,
  fireSpread: 'low',
  startRangers: START_RANGERS,
  campMul: 1,
  heroXpMul: 1,
  zombieHp: 1,
  lootRate: 1,
  horde: 'auto',
};

/** Fire spread & building heat multiplier for each fireSpread policy. */
export const FIRE_SPREAD_MUL: Readonly<Record<FireSpreadMode, number>> = {
  off: 0,
  low: 0.4,
  normal: 1,
};

/** Rubble block duration in seconds for each rubble policy (0 = instant rebuild, Infinity = permanent). */
export const RUBBLE_SEC: Readonly<Record<RubbleMode, number>> = {
  off: 0,
  short: 15,
  normal: RUBBLE_LIFE,
  permanent: Number.POSITIVE_INFINITY,
};

export interface RuleOption<V> {
  readonly v: V;
  readonly label: string;
}

const opt = <V>(v: V, label: string): RuleOption<V> => ({ v, label });

export const RULE_OPTIONS = {
  waves: [opt(5, '5 波'), opt(7, '7 波'), opt(9, '9 波'), opt(12, '12 波'), opt(15, '15 波')],
  firstWave: [opt(90, '1.5 分'), opt(120, '2 分'), opt(180, '3 分'), opt(240, '4 分'), opt(300, '5 分')],
  waveGap: [opt(90, '1.5 分'), opt(110, '1.8 分'), opt(150, '2.5 分'), opt(210, '3.5 分')],
  nightLen: [opt(0.5, '0.5×'), opt(1, '1×'), opt(1.5, '1.5×'), opt(2, '2×')],
  woodPerTree: [opt(30, '30'), opt(60, '60'), opt(120, '120'), opt(240, '240'), opt(0, '无限')],
  startGold: [opt(150, '150'), opt(300, '300'), opt(500, '500'), opt(1000, '1000'), opt(2500, '2500')],
  startWood: [opt(100, '100'), opt(180, '180'), opt(300, '300'), opt(600, '600'), opt(1500, '1500')],
  incomeMul: [opt(0.75, '0.75×'), opt(1, '1×'), opt(1.5, '1.5×'), opt(2, '2×'), opt(3, '3×')],
  terrMul: [opt(0.75, '0.75×'), opt(1, '1×'), opt(1.5, '1.5×'), opt(2, '2×'), opt(0, '全图')],
  rubble: [
    opt<RubbleMode>('off', '原地重建'),
    opt<RubbleMode>('short', '15 秒'),
    opt<RubbleMode>('normal', '45 秒'),
    opt<RubbleMode>('permanent', '永久废墟'),
  ],
  buildSpeed: [opt(1, '1×'), opt(1.5, '1.5×'), opt(2, '2×'), opt(10, '极速')],
  fireSpread: [
    opt<FireSpreadMode>('off', '关闭'),
    opt<FireSpreadMode>('low', '减缓'),
    opt<FireSpreadMode>('normal', '标准'),
  ],
  startRangers: [opt(2, '2 兵'), opt(4, '4 兵'), opt(6, '6 兵'), opt(8, '8 兵')],
  campMul: [opt(0.5, '0.5×'), opt(1, '1×'), opt(1.5, '1.5×'), opt(2, '2×')],
  heroXpMul: [opt(0.75, '0.75×'), opt(1, '1×'), opt(1.5, '1.5×'), opt(2, '2×'), opt(3, '3×')],
  zombieHp: [opt(0.5, '0.5×'), opt(0.75, '0.75×'), opt(1, '1×'), opt(1.5, '1.5×'), opt(2, '2×')],
  lootRate: [opt(1, '1×'), opt(1.5, '1.5×'), opt(2, '2×'), opt(3, '3×')],
  horde: [
    opt<HordeMode>('auto', '随难度'),
    opt<HordeMode>('off', '固定波次'),
    opt<HordeMode>('commander', '指挥官'),
    opt<HordeMode>('full', '完整阵营'),
  ],
} as const satisfies { [K in keyof GameRules]: readonly RuleOption<GameRules[K]>[] };

export type RuleKey = keyof GameRules;

export interface RulePreset {
  readonly key: string;
  readonly name: string;
  readonly desc: string;
  readonly trees?: 'sparse' | 'normal' | 'dense' | 'lush';
  readonly rules: GameRules;
}

/** One-click ARK-style launcher presets. */
export const RULE_PRESETS: readonly RulePreset[] = [
  {
    key: 'standard',
    name: '标准孤城',
    desc: '魔兽快节奏 · 9 波 · 2 分备战 · 无限木材 · 原地重建',
    trees: 'normal',
    rules: { ...DEFAULT_RULES },
  },
  {
    key: 'builder',
    name: '种田基建',
    desc: '5 分备战 · 2× 领土 · 禁火蔓延 · 原地重建 · 6 兵开局',
    trees: 'dense',
    rules: {
      ...DEFAULT_RULES,
      firstWave: 300,
      waveGap: 210,
      woodPerTree: 0,
      startGold: 500,
      startWood: 300,
      incomeMul: 1.5,
      terrMul: 2,
      rubble: 'off',
      buildSpeed: 1.5,
      fireSpread: 'off',
      startRangers: 6,
    },
  },
  {
    key: 'arcade',
    name: '爽快割草',
    desc: '全图建造 · 8 兵 · 2× 营地/经验/掉率 · 无限木材',
    trees: 'lush',
    rules: {
      ...DEFAULT_RULES,
      firstWave: 180,
      woodPerTree: 0,
      startGold: 1000,
      startWood: 600,
      incomeMul: 2,
      terrMul: 0,
      rubble: 'off',
      buildSpeed: 2,
      fireSpread: 'off',
      startRangers: 8,
      campMul: 2,
      heroXpMul: 2,
      zombieHp: 0.75,
      lootRate: 2,
    },
  },
  {
    key: 'hardcore',
    name: '极限求生',
    desc: '12 波高压 · 2 兵开局 · 有限林地 · 标准火势 · 永久废墟',
    trees: 'sparse',
    rules: {
      ...DEFAULT_RULES,
      waves: 12,
      firstWave: 90,
      waveGap: 90,
      woodPerTree: 30,
      startGold: 150,
      startWood: 100,
      incomeMul: 0.75,
      rubble: 'permanent',
      fireSpread: 'normal',
      startRangers: 2,
      campMul: 1.5,
      zombieHp: 1.5,
    },
  },
];

/** Normalizes untrusted rule values against RULE_OPTIONS; unknown/invalid keys fall back to DEFAULT_RULES. */
export function normalizeRules(o: unknown): GameRules {
  const out: Record<string, unknown> = { ...DEFAULT_RULES };
  if (typeof o !== 'object' || !o) return out as unknown as GameRules;
  for (const k of Object.keys(DEFAULT_RULES) as RuleKey[]) {
    const v = (o as Record<string, unknown>)[k];
    if ((RULE_OPTIONS[k] as readonly RuleOption<unknown>[]).some((opt) => opt.v === v)) out[k] = v;
  }
  return out as unknown as GameRules;
}

/** True when every field of `r` equals `DEFAULT_RULES`. */
export const isDefaultRules = (r: GameRules): boolean =>
  (Object.keys(DEFAULT_RULES) as RuleKey[]).every((k) => r[k] === DEFAULT_RULES[k]);

/** Number of customized rule fields (including non-standard forest density when passed). */
export const customRuleCount = (r: GameRules, trees = 'normal'): number =>
  (Object.keys(DEFAULT_RULES) as RuleKey[]).reduce((n, k) => n + (r[k] === DEFAULT_RULES[k] ? 0 : 1), 0) +
  (trees === 'normal' ? 0 : 1);

/** Estimated total match length in minutes (prep + waves + final fight margin). */
export const estMatchMinutes = (r: GameRules): number =>
  Math.round((r.firstWave + (r.waves - 1) * r.waveGap + 90) / 60);
