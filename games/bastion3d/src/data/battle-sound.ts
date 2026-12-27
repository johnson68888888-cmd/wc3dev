// Sound priorities, repetition windows and the recorded banks for battle presentation.
import type { Cue } from '@wc3dev/sfx';
import type { SFX_BODIES } from '../assets/sfx/sfx-bodies.ts';
import type { SFX_COMBAT } from '../assets/sfx/sfx-combat.ts';
import type { SFX_SIGNALS } from '../assets/sfx/sfx-signals.ts';
import type { SFX_VOICES_EN } from '../assets/sfx/sfx-voices-en.ts';
import type { SFX_WORKS } from '../assets/sfx/sfx-works.ts';
import type { SkillKey } from './skills.ts';

export type BodyClip = keyof typeof SFX_BODIES;
export type BattleClip = BodyClip | keyof typeof SFX_COMBAT | keyof typeof SFX_SIGNALS | keyof typeof SFX_WORKS;
export type SpokenLine = keyof typeof SFX_VOICES_EN;

export const MIX = {
  volley: { gap: 1350, tier: 1, vol: 0.44, jitter: 0.01 },
  rotary: { gap: 360, tier: 0, vol: 0.39, jitter: 0.02 },
  step: { gap: 225, tier: 0, vol: 0.26, jitter: 0.065 },
  tread: { gap: 210, tier: 1, vol: 0.42, jitter: 0.046 },
  veil: { gap: 3500, tier: 1, vol: 0.16, jitter: 0.02 },
  wound: { gap: 185, tier: 0, vol: 0.28, jitter: 0.07 },
  blow: { gap: 94, tier: 0, vol: 0.52, jitter: 0.045 },
  swarm: { gap: 275, tier: 0, vol: 0.38, jitter: 0.055 },
  splash: { gap: 360, tier: 1, vol: 0.54, jitter: 0.032 },
  shot: { gap: 165, tier: 1, vol: 0.53, jitter: 0.03 },
  turn: { gap: 102, tier: 1, vol: 0.35, jitter: 0.062 },
  lift: { gap: 180, tier: 1, vol: 0.62, jitter: 0.015 },
  accent: { gap: 135, tier: 2, vol: 0.91, jitter: 0.012, duck: [0.72, 0.44] },
  cinder: { gap: 250, tier: 1, vol: 0.35, jitter: 0.093 },
  crush: { gap: 135, tier: 2, vol: 0.87, jitter: 0.016, duck: [0.68, 0.75] },
  heavy: { gap: 170, tier: 1, vol: 0.65, jitter: 0.035 },
  room: { gap: 540, tier: 0, vol: 0.37, jitter: 0.03 },
  work: { gap: 265, tier: 1, vol: 0.57, jitter: 0.025 },
  select: { gap: 215, tier: 1, vol: 0.62, jitter: 0, solo: 'work' },
  tick: { gap: 830, tier: 0, vol: 0.26, jitter: 0.05 },
  alert: { gap: 1700, tier: 2, vol: 0.64, jitter: 0, duck: [0.71, 0.9] },
  guard: { gap: 3500, tier: 1, vol: 0.66, jitter: 0.018 },
  pack: { gap: 3500, tier: 1, vol: 0.93, jitter: 0.018 },
  spell: { gap: 340, tier: 1, vol: 0.7, jitter: 0.015 },
  power: { gap: 980, tier: 2, vol: 0.89, jitter: 0, duck: [0.55, 1.5] },
  troop: { gap: 31000, tier: 1, vol: 0.56, jitter: 0, solo: 'ack', priority: 0, duck: [0.8, 1.1] },
  call: { gap: 9500, tier: 2, vol: 0.95, jitter: 0, solo: 'ack', priority: 1, duck: [0.56, 1.85] },
  herald: { gap: 16000, tier: 2, vol: 0.89, jitter: 0, solo: 'ack', priority: 1, duck: [0.59, 1.75] },
  lord: { gap: 7000, tier: 2, vol: 1, jitter: 0, solo: 'ack', priority: 2, duck: [0.46, 2.55] },
  toll: { gap: 6100, tier: 2, vol: 1.08, jitter: 0, solo: 'ack', priority: 3, duck: [0.35, 3.25] },
} as const satisfies Record<string, Cue>;

export const INVOCATION: Partial<Record<SkillKey, SpokenLine>> = {
  pierce: 'en-hero-5',
  flare: 'en-hero-6',
  dawn: 'en-hero-7',
  stomp: 'en-iron-5',
  bulwark: 'en-iron-6',
  unbowed: 'en-iron-7',
  windwalk: 'en-blademaster-5',
  dash: 'en-blademaster-6',
  bladestorm: 'en-blademaster-4',
  frostnova: 'en-lichking-5',
  raiseghoul: 'en-lichking-6',
  frostwyrm: 'en-lichking-7',
};

export const FATHER_IMPACT = [
  'cast-weep',
  'cast-ribs',
  'cast-harvest',
  'cast-knell',
] as const satisfies readonly BattleClip[];
