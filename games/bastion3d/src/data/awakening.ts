// Final weapon rank. Wave radii and speeds are shared by simulation and presentation.

import { t } from '../i18n/t.ts';
import type { HeroKind } from './hero.ts';

export const AWAKENING = {
  watcher: { name: t`天穹裁决`, pct: 0.5, r: 7, speed: 0, life: 0 },
  iron: { name: t`熔炉断层`, pct: 0.5, r: 3.12, speed: 15, life: 0.78 },
  blademaster: { name: t`血月断空`, pct: 0.65, r: 4.95, speed: 18, life: 0.36 },
  lichking: { name: t`霜魂裂渊`, pct: 0.6, r: 3.12, speed: 17, life: 0.78 },
} as const satisfies Record<HeroKind, { name: string; pct: number; r: number; speed: number; life: number }>;
export const WAVE = { targets: 2, half: 1.08, core: 0.16, capacity: 12, splash: 0.1 };
export const SUN_ARROW = { none: 0, main: 1, talent: 2, twin: 3 } as const;
export function waveRadius(kind: HeroKind, start: number, t: number): number {
  const a = AWAKENING[kind];
  return Math.min(a.r, start + Math.max(0, t) * a.speed);
}
