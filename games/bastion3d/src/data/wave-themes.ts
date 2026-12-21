// Themed wave roster: WC3-style titles and subtle zombie-mix accents for waves 1-9.
import { t } from '../i18n/t.ts';

export interface WaveTheme {
  title: string;
  runnerAdd: number;
  fatAdd: number;
}

const WAVE_THEMES: readonly WaveTheme[] = [
  { title: t`腐朽先遣`, runnerAdd: 0, fatAdd: 0 },
  { title: t`疾尸突袭`, runnerAdd: 0.14, fatAdd: 0 },
  { title: t`血月精锐`, runnerAdd: 0.05, fatAdd: 0 },
  { title: t`巨兽压境`, runnerAdd: 0, fatAdd: 0.1 },
  { title: t`爆裂狂潮`, runnerAdd: 0.05, fatAdd: 0.04 },
  { title: t`破城攻势`, runnerAdd: 0, fatAdd: 0.08 },
  { title: t`暗夜围猎`, runnerAdd: 0.14, fatAdd: 0 },
  { title: t`末日序曲`, runnerAdd: 0.08, fatAdd: 0.08 },
  { title: t`尸王降临`, runnerAdd: 0, fatAdd: 0 },
] as const;

const HELL_END: readonly WaveTheme[] = [
  { title: t`血月奔袭`, runnerAdd: 0.12, fatAdd: 0 },
  { title: t`巨尸围城`, runnerAdd: 0, fatAdd: 0.1 },
  { title: t`永夜葬钟`, runnerAdd: 0, fatAdd: 0 },
];

/** Theme entry for 1-based wave k (cycles cleanly in endless/custom waves). */
export function waveTheme(k: number, hell = false): WaveTheme {
  if (hell && k > WAVE_THEMES.length && k <= WAVE_THEMES.length + HELL_END.length)
    return HELL_END[k - WAVE_THEMES.length - 1];
  const idx = Math.max(0, k - 1);
  return WAVE_THEMES[idx < WAVE_THEMES.length ? idx : idx % WAVE_THEMES.length];
}
