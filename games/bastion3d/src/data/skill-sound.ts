// Hero attack and status sounds. Distance, line of sight and the effects bus apply to every layer.
import { CLEAVE_KIND, KING_MOVE } from '../sim/events.ts';
import { type BattleClip, MIX } from './battle-sound.ts';
import { blowCue, chargeCue } from './cast-sound.ts';
import type { HeroKind } from './hero.ts';
import type { SkillKey } from './skills.ts';

export const SWEEPS: Record<number, readonly [BattleClip, (typeof MIX)[keyof typeof MIX]]> = {
  [CLEAVE_KIND.swing]: ['cast-cleave', MIX.blow],
  [CLEAVE_KIND.storm]: ['blade-pass', MIX.turn],
  [CLEAVE_KIND.wind]: ['cast-wind-break', MIX.heavy],
  [CLEAVE_KIND.dash]: ['cast-gale-hit', MIX.heavy],
  [CLEAVE_KIND.aftershock]: ['cast-aftershock', MIX.heavy],
  [CLEAVE_KIND.thorns]: ['cast-thorns', MIX.room],
  [CLEAVE_KIND.wave]: ['cast-critstrike', MIX.room],
};

export const FOCUS: Partial<Record<SkillKey, BattleClip>> = {
  pierce: 'draw-pierce',
  flare: 'draw-flare',
  dawn: 'draw-dawn',
  stomp: 'draw-stomp',
  bulwark: 'draw-bulwark',
  unbowed: 'draw-unbowed',
  windwalk: 'draw-windwalk',
  dash: 'draw-dash',
  bladestorm: 'draw-storm',
  frostnova: 'draw-frost',
  raiseghoul: 'draw-ghoul',
  frostwyrm: 'draw-wyrm',
};
export const FOLLOW = {
  air: 0.82,
  pulse: 0.18,
  width: 0.15,
  fire: 0.37,
  stride: 0.38,
  // Maximum time remaining just before natural expiry at the fastest simulation step.
  settle: 0.26,
} as const;

/** Only play the longer unveiling at +10. Routine attacks use two short contacts instead. */
type Weapon = readonly [lift: BattleClip, unveil: BattleClip, wave: BattleClip, contact: BattleClip];
export const WEAPON_SOUND: Record<HeroKind, Weapon> = {
  watcher: ['lift-sun', 'cast-awake-sun', 'wave-sun', 'edge-sun'],
  iron: ['lift-forge', 'cast-awake-forge', 'wave-forge', 'edge-forge'],
  blademaster: ['lift-moon', 'cast-awake-moon', 'wave-moon', 'edge-moon'],
  lichking: ['lift-rift', 'cast-awake-rift', 'wave-rift', 'edge-rift'],
};
export const KING_START: Record<number, BattleClip> = {
  [KING_MOVE.lift]: 'cast-king-heave',
  [KING_MOVE.charge]: 'cast-king-rush',
  [KING_MOVE.summon]: 'cast-king-summon',
};
export const KING_PREPARE = chargeCue('king');
export const KING_IMPACT = blowCue('king');
