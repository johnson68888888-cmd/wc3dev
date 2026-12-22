// Customizable ARK-style world & match rules: wave count/duration, resources, tree yield, territory expansion,
// build speed, zombie health and loot rate. Plain serializable values (saved, replayed, hashed).

import { t } from '../i18n/t.ts';
import { FIRST_WAVE, HELL, START, START_RANGERS, WAVE_GAP, WAVES } from './game.ts';
import { NIGHT } from './night.ts';

/** Forest and building fire spread policy: off (no spread), low (slowed), or normal. */
export type FireSpreadMode = 'off' | 'low' | 'normal';
/** Automatic play runs the full economy on all five difficulties. Explicit custom wave settings remain available. */
export type HordeMode = 'auto' | 'off' | 'commander' | 'full';

/** Opt-in sandbox clock. Seconds of daylight and darkness, independent of campaign wave intervals. */
export interface DayCycle {
  readonly day: number;
  readonly night: number;
}

export const DEFAULT_DAY_CYCLE: DayCycle = { day: 180, night: 60 };
export const DAY_CYCLE_LIMITS = { min: 30, max: 600 } as const;

export interface GameRules {
  readonly dayCycle?: DayCycle;
  readonly endless?: true;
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
  readonly allies: boolean;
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
  buildSpeed: 1,
  fireSpread: 'low',
  startRangers: START_RANGERS,
  campMul: 1,
  heroXpMul: 1,
  zombieHp: 1,
  lootRate: 1,
  horde: 'auto',
  allies: false,
};

/** Fire spread & building heat multiplier for each fireSpread policy. */
export const FIRE_SPREAD_MUL: Readonly<Record<FireSpreadMode, number>> = {
  off: 0,
  low: 0.4,
  normal: 1,
};

export interface RuleOption<V> {
  readonly v: V;
  readonly label: string;
}

const opt = <V>(v: V, label: string): RuleOption<V> => ({ v, label });

export const RULE_OPTIONS = {
  waves: [opt(5, t`5 波`), opt(7, t`7 波`), opt(9, t`9 波`), opt(12, t`12 波`), opt(15, t`15 波`)],
  firstWave: [opt(90, t`1.5 分`), opt(120, t`2 分`), opt(180, t`3 分`), opt(240, t`4 分`), opt(300, t`5 分`)],
  waveGap: [opt(90, t`1.5 分`), opt(110, t`1.8 分`), opt(150, t`2.5 分`), opt(210, t`3.5 分`)],
  nightLen: [opt(0.5, '0.5×'), opt(1, '1×'), opt(1.5, '1.5×'), opt(2, '2×')],
  woodPerTree: [opt(30, '30'), opt(60, '60'), opt(120, '120'), opt(240, '240'), opt(0, t`无限`)],
  startGold: [opt(150, '150'), opt(300, '300'), opt(500, '500'), opt(1000, '1000'), opt(2500, '2500')],
  startWood: [opt(100, '100'), opt(180, '180'), opt(300, '300'), opt(600, '600'), opt(1500, '1500')],
  incomeMul: [opt(0.75, '0.75×'), opt(1, '1×'), opt(1.5, '1.5×'), opt(2, '2×'), opt(3, '3×')],
  terrMul: [opt(0.75, '0.75×'), opt(1, '1×'), opt(1.5, '1.5×'), opt(2, '2×'), opt(0, t`全图`)],
  buildSpeed: [opt(1, '1×'), opt(1.5, '1.5×'), opt(2, '2×'), opt(10, t`极速`)],
  fireSpread: [
    opt<FireSpreadMode>('off', t`关闭`),
    opt<FireSpreadMode>('low', t`减缓`),
    opt<FireSpreadMode>('normal', t`标准`),
  ],
  startRangers: [opt(2, t`2 兵`), opt(4, t`4 兵`), opt(6, t`6 兵`), opt(8, t`8 兵`)],
  campMul: [opt(0.5, '0.5×'), opt(1, '1×'), opt(1.5, '1.5×'), opt(2, '2×')],
  heroXpMul: [opt(0.75, '0.75×'), opt(1, '1×'), opt(1.5, '1.5×'), opt(2, '2×'), opt(3, '3×')],
  zombieHp: [opt(0.5, '0.5×'), opt(0.75, '0.75×'), opt(1, '1×'), opt(1.5, '1.5×'), opt(2, '2×')],
  lootRate: [opt(1, '1×'), opt(1.5, '1.5×'), opt(2, '2×'), opt(3, '3×')],
  allies: [opt(false, t`单独坚守`), opt(true, t`盟友协防`)],
  horde: [
    opt<HordeMode>('auto', t`随难度`),
    opt<HordeMode>('off', t`固定波次`),
    opt<HordeMode>('commander', t`指挥官`),
    opt<HordeMode>('full', t`完整阵营`),
  ],
} as const satisfies { [K in RuleKey]: readonly RuleOption<GameRules[K]>[] };

export type RuleKey = Exclude<keyof GameRules, 'dayCycle' | 'endless'>;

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
    name: t`标准孤城`,
    desc: t`魔兽快节奏 · 9 波 · 2 分备战 · 无限木材`,
    trees: 'normal',
    rules: { ...DEFAULT_RULES },
  },
  {
    key: 'builder',
    name: t`种田基建`,
    desc: t`5 分备战 · 2× 领土 · 禁火蔓延 · 6 兵开局`,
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
      buildSpeed: 1.5,
      fireSpread: 'off',
      startRangers: 6,
    },
  },
  {
    key: 'arcade',
    name: t`爽快割草`,
    desc: t`全图建造 · 8 兵 · 2× 营地/经验/掉率 · 无限木材`,
    trees: 'lush',
    rules: {
      ...DEFAULT_RULES,
      firstWave: 180,
      woodPerTree: 0,
      startGold: 1000,
      startWood: 600,
      incomeMul: 2,
      terrMul: 0,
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
    name: t`极限求生`,
    desc: t`12 波高压 · 2 兵开局 · 有限林地 · 标准火势`,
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
  if ((o as GameRules).endless === true) out.endless = true;
  const cycle = (o as { dayCycle?: unknown }).dayCycle;
  if (typeof cycle === 'object' && cycle !== null) {
    const { day, night } = cycle as Partial<DayCycle>;
    if (validCycleSeconds(day) && validCycleSeconds(night)) out.dayCycle = { day, night };
  }
  return out as unknown as GameRules;
}

export function validCycleSeconds(n: unknown): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n >= DAY_CYCLE_LIMITS.min && n <= DAY_CYCLE_LIMITS.max;
}

export const firstWaveSeconds = (r: GameRules): number => r.dayCycle?.day ?? r.firstWave;
export const cycleSeconds = (c: DayCycle): number => c.day + c.night;
export const waveIntervalSeconds = (r: GameRules, wave: number): number =>
  wave === 0 ? firstWaveSeconds(r) : r.dayCycle ? cycleSeconds(r.dayCycle) : r.waveGap;
export const nightSeconds = (r: GameRules): number => r.dayCycle?.night ?? NIGHT.len * r.nightLen;

/** True when every field of `r` equals `DEFAULT_RULES`. */
export const isDefaultRules = (r: GameRules): boolean =>
  !r.endless && !r.dayCycle && (Object.keys(DEFAULT_RULES) as RuleKey[]).every((k) => r[k] === DEFAULT_RULES[k]);

/** Hell has a fixed campaign. Keep other difficulties' custom wave count in the launcher preferences. */
export function campaignRules(r: GameRules, diff: number): GameRules {
  if (diff === HELL.v) return r.endless ? { ...r, horde: 'full', waves: HELL.waves } : { ...r, waves: HELL.waves };
  if (!r.endless) return r;
  const { endless: _, ...normal } = r;
  return normal;
}
export const waveLimit = (r: GameRules): number => (r.endless ? Number.POSITIVE_INFINITY : r.waves);

/** Number of customized rule fields (including non-standard forest density when passed). */
export const customRuleCount = (r: GameRules, trees = 'normal', diff = 1): number =>
  (Object.keys(DEFAULT_RULES) as RuleKey[]).reduce(
    (n, k) =>
      n + (r[k] === DEFAULT_RULES[k] || (diff === HELL.v && (k === 'waves' || (k === 'horde' && r.endless))) ? 0 : 1),
    0,
  ) +
  (trees === 'normal' ? 0 : 1) +
  (r.dayCycle ? 1 : 0) +
  Number(!!r.endless);

/** Estimated total match length in minutes (prep + waves + final fight margin). */
export const estMatchMinutes = (r: GameRules): number =>
  Math.round((firstWaveSeconds(r) + (r.waves - 1) * (r.dayCycle ? cycleSeconds(r.dayCycle) : r.waveGap) + 90) / 60);
