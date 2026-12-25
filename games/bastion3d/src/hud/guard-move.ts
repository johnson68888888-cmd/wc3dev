// The 招式 row of a selected guard of a great hall, wild or in the player's pay: the move it is making, and what all of
// its moves do.

import { mageIn } from '../arcane/house.ts';
import { HUNTERS } from '../calamity/roll.ts';
import { isLord, LORD_TURNS, MAGE_MOVES, type MageId, moveOf } from '../data/arcane.ts';
import { isArcaneGuard, mageOfGuard } from '../data/arcane-wild.ts';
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

/** `clip`: what a calamity or one of the arcane court is doing. */
export function guardMove(id: GuardId, m: Member | undefined, f: Fighter | undefined, clip = ''): StatRow {
  if (isArcaneGuard(id)) return mageMove(mageOfGuard(id), clip);
  if (isUnit(id)) return forgeMove(id, f);
  return isFiend(id) ? fiendMove(id, clip) : courtMove(id, m);
}
/** One of the arcane court; its master tells of the two changes ahead of her. */
function mageMove(id: MageId, clip: string): StatRow {
  const all = MAGE_MOVES[id];
  const turns = clip === 'Change' || clip === 'Arise';
  const [second, third] = LORD_TURNS.map((share) => Math.round(share * 100));
  return {
    label: t`招式`,
    value: turns ? t`变身` : (moveOf(id, clip) ?? all[0]).name,
    tip: () => [...all.map(line), ...(isLord(id) ? [t`生命低于 ${second}% 和 ${third}% 时变身，变身时不受伤害`] : [])],
  };
}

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
/** What the calamity or the mage in row i is doing. */
export const guardClip = (i: number): string => mageIn(i)?.clip ?? HUNTERS.find((m) => m.key === Z.id[i])?.clip ?? '';
