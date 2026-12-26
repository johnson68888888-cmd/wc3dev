// Weapon reports follow the owner of the shot. Negative sources identify towers and garrisons.
import { type BattleClip, INVOCATION, MIX, type SpokenLine } from '../data/battle-sound.ts';
import { SHOTS } from '../data/shots.ts';
import { FOCUS } from '../data/skill-sound.ts';
import { SKILL, type SkillKey } from '../data/skills.ts';
import { UNIT_SOUNDS } from '../data/unit-sound.ts';
import type { UnitKey } from '../data/units.ts';
import { PERCH_SOURCE, RAY } from '../units/proj-store.ts';
import { SOL, UNIT_KEYS } from '../units/units.ts';
import { soundField, speechAt } from './battle.ts';

const CREW: Partial<Record<number, BattleClip>> = {
  [PERCH_SOURCE.arrow]: 'atk-bow',
  [PERCH_SOURCE.sniper]: 'atk-rifle',
  [PERCH_SOURCE.firebearer]: 'atk-oil',
  [PERCH_SOURCE.frost]: 'atk-frost',
  [PERCH_SOURCE.winter]: 'atk-frost',
  [PERCH_SOURCE.acid]: 'atk-spit',
  [PERCH_SOURCE.D03]: 'atk-artillery',
  [PERCH_SOURCE.D04]: 'atk-web',
  [PERCH_SOURCE.D05]: 'atk-rocket',
  [PERCH_SOURCE.spike]: 'atk-bone',
  [PERCH_SOURCE.dock]: 'atk-artillery',
};
const BARK: Partial<Record<UnitKey, SpokenLine>> = {
  mortar: 'en-mortar-5',
  firebearer: 'en-firebearer-5',
  ranger: 'en-ranger-5',
};

function shotClip(source: number, scale: number): BattleClip {
  if (source > 0) return UNIT_SOUNDS[UNIT_KEYS[source - 1]].attack;
  const perch = CREW[source];
  if (perch) return perch;
  if (scale >= Math.fround(SHOTS.stone.scale)) return 'atk-stone';
  if (scale >= Math.fround(SHOTS.bolt.scale)) return 'atk-ballista';
  return 'atk-tower';
}
export function soundShot(x: number, z: number, scale: number, source: number): void {
  const key = shotClip(source, scale);
  soundField(x, z, key, MIX.shot);
  if (key === 'atk-rifle') soundField(x, z, 'atk-reload', MIX.tick);
  const line = source > 0 && BARK[UNIT_KEYS[source - 1]];
  if (line) speechAt(x, z, line, MIX.troop);
}

export function melee(x: number, z: number, crit: number, index: number): void {
  const model = UNIT_SOUNDS[UNIT_KEYS[index]];
  soundField(x, z, model.attack, MIX.shot);
  if (crit) soundField(x, z, model.impact, MIX.wound);
}
export function injured(x: number, z: number, fatal: number, index: number): void {
  const model = UNIT_SOUNDS[UNIT_KEYS[index]];
  soundField(x, z, fatal ? model.die : model.wound, fatal ? MIX.room : MIX.wound);
}

export function closeShot(x: number, z: number, owner: number, slot: number): void {
  const s = SOL[slot];
  if (s?.id === owner) soundField(x, z, UNIT_SOUNDS[s.def.key].impact, MIX.wound);
}

export function rayHit(x: number, z: number, _v: number, kind: number): void {
  soundField(x, z, kind === RAY.sniper ? 'atk-penetrate' : 'atk-arrow', MIX.wound);
}

export function heroLine(key: SkillKey, x: number, z: number): void {
  const focus = FOCUS[key];
  if (focus) soundField(x, z, focus, MIX.lift);
  const line = INVOCATION[key];
  if (line) speechAt(x, z, line);
}
/** Called from the release frame, never from the button click. */
export function heroRelease(key: SkillKey, x: number, z: number): void {
  const mix = 'ult' in SKILL[key] ? MIX.power : key === 'stomp' || key === 'frostnova' ? MIX.accent : MIX.spell;
  soundField(x, z, `cast-${key}`, mix);
}
