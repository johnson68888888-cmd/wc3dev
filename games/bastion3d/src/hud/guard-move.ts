// The 招式 row of a selected guard of a great hall, wild or in the player's pay: the move it is making, and what all of
// its moves do.

import { HUNTERS } from '../calamity/roll.ts';
import { NATURES } from '../data/calamity-natures.ts';
import { SERVITORS } from '../data/calamity-retinue.ts';
import { type FiendId, isCalamity, isFiend } from '../data/calamity-wild.ts';
import { type CourtId, EMPRESS_RAGE } from '../data/court-wild.ts';
import type { GuardId } from '../data/hall-posts.ts';
import { isForm, MOVES, TURNS } from '../data/sky-boss.ts';
import { isUnit, UNIT, type UnitId } from '../data/sky-units.ts';
import { COURT } from '../data/tide.ts';
import { t, tr } from '../i18n/t.ts';
import type { Fighter } from '../sky/fighter.ts';
import type { Member } from '../tide/court.ts';
import { Z } from '../zombies/zombies.ts';
import type { StatRow } from './sel-card.tsx';

/** `clip`: what a calamity is doing. */
export const guardMove = (id: GuardId, m: Member | undefined, f: Fighter | undefined, clip = ''): StatRow =>
  isUnit(id) ? forgeMove(id, f) : isFiend(id) ? fiendMove(id, clip) : courtMove(id, m);

const line = (d: { name: string; note: string }): string => `${tr(d.name)} · ${tr(d.note)}`;
function courtMove(id: CourtId, m: Member | undefined): StatRow {
  const { blow, skills } = COURT[id];
  const now = m?.move && m.move !== 'blow' ? skills[m.move] : blow;
  return {
    label: t`招式`,
    value: tr(now.name),
    tip: () => [
      ...[blow, ...Object.values(skills)].map(line),
      ...(m?.wild && id === 'QE' ? [t`生命低于 ${Math.round(EMPRESS_RAGE * 100)}% 后才会召来巨鲲`] : []),
    ],
  };
}
/** A calamity, or one who serves it. */
function fiendMove(id: FiendId, clip: string): StatRow {
  const own = isCalamity(id) ? NATURES[id].moves : {};
  const all = Object.values(own);
  const now = own[clip] ?? all[0];
  if (now) return { label: t`招式`, value: tr(now.name), tip: () => all.map(line) };
  const wait = id === 'coffin' || isCalamity(id) ? 0 : SERVITORS[id].wait;
  return { label: t`攻速`, value: wait ? `${wait}s` : t`无`, tip: () => [t`随白夜遗后出战，她倒下时一同消失`] };
}
function forgeMove(id: UnitId, f: Fighter | undefined): StatRow {
  const { blow, skill, note } = UNIT[id];
  const great = isForm(id) ? MOVES[id] : [{ clip: 'Skill', name: skill, note }];
  const now = f?.clip === 'Ascend' ? t`变身` : great.find((d) => d.clip === f?.clip)?.name;
  return {
    label: t`招式`,
    value: now ?? blow,
    tip: () => [
      blow,
      ...great.map(line),
      ...(isForm(id) ? [note] : []),
      ...(id === 'J2' ? [t`生命低于 ${Math.round(TURNS * 100)}% 后变身，变身时不受伤害，变身后生命全满`] : []),
    ],
  };
}
/** What the calamity in row i is doing. */
export const fiendClip = (i: number): string => HUNTERS.find((m) => m.key === Z.id[i])?.clip ?? '';
