// Customizable ARK-style world & match rules: wave count/duration, resources, tree yield, territory expansion,
// rubble rebuild policy, build speed, zombie health and loot rate. Plain serializable values (saved, replayed, hashed).
import { BLD_RULES } from './building-rules.ts';
import { FIRST_WAVE, START, WAVE_GAP, WAVES } from './game.ts';
import { RUBBLE_LIFE } from './rubble.ts';

/**
 * What happens to a destroyed building's footprint: immediate rebuild, short/normal rubble delay, or permanent ruin.
 */
export type RubbleMode = 'off' | 'short' | 'normal' | 'permanent';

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
  /** Multiplier on all zombie max HP. */
  readonly zombieHp: number;
  /** Multiplier on gear drop chance. */
  readonly lootRate: number;
}

/** Maximum waves supported by RUN leak statistics slots. */
export const MAX_WAVES = 15;

/** Baseline rules matching the classic hardcoded constants (keeps unit tests and standard mode identical). */
export const DEFAULT_RULES: Readonly<GameRules> = {
  waves: WAVES,
  firstWave: FIRST_WAVE,
  waveGap: WAVE_GAP,
  nightLen: 1,
  woodPerTree: BLD_RULES.woodPerTree,
  startGold: START.gold,
  startWood: START.wood,
  incomeMul: 1,
  terrMul: 1,
  rubble: 'normal',
  buildSpeed: 1,
  zombieHp: 1,
  lootRate: 1,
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

export const RULE_OPTIONS = {
  waves: [
    { v: 5, label: '5 波' },
    { v: 7, label: '7 波' },
    { v: 9, label: '9 波' },
    { v: 12, label: '12 波' },
    { v: 15, label: '15 波' },
  ],
  firstWave: [
    { v: 120, label: '2 分' },
    { v: 180, label: '3 分' },
    { v: 240, label: '4 分' },
    { v: 300, label: '5 分' },
    { v: 480, label: '8 分' },
  ],
  waveGap: [
    { v: 90, label: '1.5 分' },
    { v: 150, label: '2.5 分' },
    { v: 210, label: '3.5 分' },
    { v: 300, label: '5 分' },
  ],
  nightLen: [
    { v: 0.5, label: '0.5×' },
    { v: 1, label: '1×' },
    { v: 1.5, label: '1.5×' },
    { v: 2, label: '2×' },
  ],
  woodPerTree: [
    { v: 30, label: '30' },
    { v: 60, label: '60' },
    { v: 120, label: '120' },
    { v: 240, label: '240' },
    { v: 0, label: '无限' },
  ],
  startGold: [
    { v: 150, label: '150' },
    { v: 250, label: '250' },
    { v: 500, label: '500' },
    { v: 1000, label: '1000' },
    { v: 2500, label: '2500' },
  ],
  startWood: [
    { v: 100, label: '100' },
    { v: 150, label: '150' },
    { v: 300, label: '300' },
    { v: 600, label: '600' },
    { v: 1500, label: '1500' },
  ],
  incomeMul: [
    { v: 0.75, label: '0.75×' },
    { v: 1, label: '1×' },
    { v: 1.5, label: '1.5×' },
    { v: 2, label: '2×' },
    { v: 3, label: '3×' },
  ],
  terrMul: [
    { v: 0.75, label: '0.75×' },
    { v: 1, label: '1×' },
    { v: 1.5, label: '1.5×' },
    { v: 2, label: '2×' },
    { v: 0, label: '全图' },
  ],
  rubble: [
    { v: 'off' as RubbleMode, label: '原地重建' },
    { v: 'short' as RubbleMode, label: '15 秒' },
    { v: 'normal' as RubbleMode, label: '45 秒' },
    { v: 'permanent' as RubbleMode, label: '永久废墟' },
  ],
  buildSpeed: [
    { v: 1, label: '1×' },
    { v: 1.5, label: '1.5×' },
    { v: 2, label: '2×' },
    { v: 10, label: '极速' },
  ],
  zombieHp: [
    { v: 0.5, label: '0.5×' },
    { v: 0.75, label: '0.75×' },
    { v: 1, label: '1×' },
    { v: 1.5, label: '1.5×' },
    { v: 2, label: '2×' },
  ],
  lootRate: [
    { v: 1, label: '1×' },
    { v: 1.5, label: '1.5×' },
    { v: 2, label: '2×' },
    { v: 3, label: '3×' },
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
    desc: '经典平衡配置 · 9 波 · 3 分备战 · 增强领土',
    trees: 'normal',
    rules: { ...DEFAULT_RULES },
  },
  {
    key: 'builder',
    name: '种田基建',
    desc: '5 分备战 · 茂密森林 · 2× 领土 · 倒塌原地重建',
    trees: 'dense',
    rules: {
      ...DEFAULT_RULES,
      firstWave: 300,
      waveGap: 210,
      woodPerTree: 240,
      startGold: 500,
      startWood: 300,
      incomeMul: 1.5,
      terrMul: 2,
      rubble: 'off',
      buildSpeed: 1.5,
    },
  },
  {
    key: 'arcade',
    name: '爽快割草',
    desc: '高资源 · 全图建造 · 极速建造 · 2× 装备掉率',
    trees: 'lush',
    rules: {
      ...DEFAULT_RULES,
      firstWave: 240,
      woodPerTree: 0,
      startGold: 1000,
      startWood: 600,
      incomeMul: 2,
      terrMul: 0,
      rubble: 'off',
      buildSpeed: 2,
      zombieHp: 0.75,
      lootRate: 2,
    },
  },
  {
    key: 'hardcore',
    name: '极限求生',
    desc: '12 波高压 · 稀疏林地 · 永久废墟不可原地重建',
    trees: 'sparse',
    rules: {
      ...DEFAULT_RULES,
      waves: 12,
      firstWave: 120,
      waveGap: 90,
      woodPerTree: 30,
      startGold: 150,
      startWood: 100,
      incomeMul: 0.75,
      rubble: 'permanent',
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

/** Estimated total match length in minutes (prep + waves + final fight margin). */
export const estMatchMinutes = (r: GameRules): number =>
  Math.round((r.firstWave + (r.waves - 1) * r.waveGap + 90) / 60);
