// The 招式 row of a selected guard of the sunken court: the move it is making, and what all of them do.
import { type CourtId, EMPRESS_RAGE } from '../data/court-wild.ts';
import { COURT } from '../data/tide.ts';
import { t, tr } from '../i18n/t.ts';
import { wildOf } from '../tide/wild.ts';
import type { StatRow } from './sel-card.tsx';

/** Row i of the horde's table is `id`. */
export function courtMove(i: number, id: CourtId): StatRow {
  const { blow, skills } = COURT[id];
  const m = wildOf(i);
  const now = m?.move && m.move !== 'blow' ? skills[m.move] : blow;
  return {
    label: t`招式`,
    value: tr(now.name),
    tip: () => [
      ...[blow, ...Object.values(skills)].map((d) => `${tr(d.name)} · ${tr(d.note)}`),
      ...(id === 'QE' ? [t`生命低于 ${Math.round(EMPRESS_RAGE * 100)}% 后才会召来巨鲲`] : []),
    ],
  };
}
