// Cue routing table: binds each baked SFX key to its synthesis spec, rate limit, priority tier, gain and ducking.
import type { BakeSpec } from './bank.ts';
import {
  BALLISTA_SPEC,
  BOW_SPEC,
  CRACK_SPEC,
  CRIT_SPEC,
  HIT_SPEC,
  SLASH_SPEC,
  SPLAT_FIRE_SPEC,
  SPLAT_SPEC,
} from './fx-combat.ts';
import { GROAN_SPEC, HORN_SPEC, ROAR_SPEC } from './fx-creatures.ts';
import { BOOM_SPEC, CAST_SPECS, type CastKind, FROST_HEAVY_SPEC, FROST_SPEC, HEAL_SPEC, ZAP_SPEC } from './fx-magic.ts';
import { ALERT_SPEC, COIN_SPEC, DENY_SPEC, FANFARE_SPECS, type FanfareKind, LOOT_SPECS } from './fx-ui.ts';
import {
  BELL_SPEC,
  BUILD_SPEC,
  CLOCK_SPEC,
  CRASH_SPEC,
  FORGE_MILESTONE_SPEC,
  FORGE_SPEC,
  SLAM_SPEC,
  THUMP_SPEC,
  UPGRADE_SPEC,
} from './fx-world.ts';
import type { Surface, Tier } from './sfx-data.ts';
import { STEP_SPECS } from './step.ts';

export interface Cue {
  /** How to synthesise it; without one it plays only from a loaded atlas. */
  readonly spec?: BakeSpec;
  readonly gap: number;
  readonly tier: Tier;
  readonly vol: number;
  readonly jitter: number;
  readonly duck?: readonly [depth: number, hold: number];
  /** A positive priority marks foreground dialogue. Only a higher priority can interrupt it. */
  readonly priority?: number;
  /** Mutually exclusive group. Ordinary (zero priority) acknowledgements replace each other. */
  readonly solo?: string;
  /** Clear the group on impact. A later wind-up must not cut off this impact's decay. */
  readonly ringOut?: boolean;
}

export const CUES = {
  thump: { spec: THUMP_SPEC, gap: 55, tier: 0, vol: 0.84, jitter: 0.06 },
  crack: { spec: CRACK_SPEC, gap: 75, tier: 0, vol: 0.84, jitter: 0.04 },
  twang: { spec: BOW_SPEC, gap: 45, tier: 0, vol: 0.78, jitter: 0.05 },
  ballista: { spec: BALLISTA_SPEC, gap: 45, tier: 0, vol: 0.9, jitter: 0.04 },
  slash: { spec: SLASH_SPEC, gap: 55, tier: 0, vol: 0.74, jitter: 0.06 },
  hit: { spec: HIT_SPEC, gap: 42, tier: 0, vol: 0.68, jitter: 0.07 },
  crit: { spec: CRIT_SPEC, gap: 65, tier: 1, vol: 0.88, jitter: 0.04 },
  splat: { spec: SPLAT_SPEC, gap: 75, tier: 0, vol: 0.76, jitter: 0.06 },
  splatFire: { spec: SPLAT_FIRE_SPEC, gap: 75, tier: 1, vol: 0.84, jitter: 0.05 },
  boom: { spec: BOOM_SPEC, gap: 95, tier: 1, vol: 0.94, jitter: 0.05, duck: [0.74, 0.55] },
  frost: { spec: FROST_SPEC, gap: 65, tier: 1, vol: 0.76, jitter: 0.04 },
  frostHeavy: { spec: FROST_HEAVY_SPEC, gap: 180, tier: 2, vol: 0.92, jitter: 0.03, duck: [0.7, 0.65] },
  zap: { spec: ZAP_SPEC, gap: 65, tier: 1, vol: 0.8, jitter: 0.05 },
  heal: { spec: HEAL_SPEC, gap: 160, tier: 1, vol: 0.78, jitter: 0 },
  build: { spec: BUILD_SPEC, gap: 100, tier: 1, vol: 0.78, jitter: 0.03 },
  upgrade: { spec: UPGRADE_SPEC, gap: 100, tier: 1, vol: 0.84, jitter: 0 },
  coin: { spec: COIN_SPEC, gap: 80, tier: 1, vol: 0.74, jitter: 0.025 },
  hammer: { spec: FORGE_SPEC, gap: 90, tier: 1, vol: 0.74, jitter: 0.025 },
  anvil: { spec: FORGE_MILESTONE_SPEC, gap: 90, tier: 1, vol: 0.88, jitter: 0.015 },
  crash: { spec: CRASH_SPEC, gap: 150, tier: 2, vol: 0.92, jitter: 0.04, duck: [0.7, 0.7] },
  clock: { spec: CLOCK_SPEC, gap: 84, tier: 1, vol: 0.72, jitter: 0.015 },
  slam: { spec: SLAM_SPEC, gap: 200, tier: 2, vol: 0.95, jitter: 0.025, duck: [0.64, 1.0] },
  bell: { spec: BELL_SPEC, gap: 200, tier: 2, vol: 0.94, jitter: 0.008, duck: [0.64, 1.1] },
  groan: { spec: GROAN_SPEC, gap: 900, tier: 0, vol: 0.68, jitter: 0.07 },
  horn: { spec: HORN_SPEC, gap: 2000, tier: 2, vol: 0.88, jitter: 0.008, duck: [0.6, 1.5] },
  alert: { spec: ALERT_SPEC, gap: 400, tier: 1, vol: 0.8, jitter: 0, duck: [0.76, 0.4] },
  deny: { spec: DENY_SPEC, gap: 150, tier: 0, vol: 0.66, jitter: 0.015 },
  roar: { spec: ROAR_SPEC, gap: 1500, tier: 2, vol: 0.95, jitter: 0.03, duck: [0.6, 1.3] },
} as const satisfies Record<string, Cue>;

export type CueKey = keyof typeof CUES;

export const castCue = (k: CastKind): Cue => ({
  spec: CAST_SPECS[k],
  gap: 120,
  tier: 1,
  vol: 0.82,
  jitter: k === 'arcane' ? 0 : 0.035,
});

export const lootCue = (tier: number): [string, Cue] => {
  const i = Math.max(0, Math.min(LOOT_SPECS.length - 1, Math.round(tier)));
  return [
    `loot:${i}`,
    {
      spec: LOOT_SPECS[i],
      gap: 90,
      tier: i >= 3 ? 2 : 1,
      vol: 0.68 + i * 0.06,
      jitter: i === 0 ? 0.025 : 0,
      duck: i >= 4 ? [0.68, 0.95] : undefined,
    },
  ];
};

export const fanfareCue = (k: FanfareKind): Cue => ({
  spec: FANFARE_SPECS[k],
  gap: 400,
  tier: 2,
  vol: 0.9,
  jitter: 0,
  duck: [0.58, 1.4],
});

export const stepCue = (s: Surface): Cue => ({ spec: STEP_SPECS[s], gap: 30, tier: 0, vol: 0.5, jitter: 0.07 });
