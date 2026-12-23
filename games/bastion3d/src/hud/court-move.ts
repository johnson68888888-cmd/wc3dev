// The 招式 row of a selected fighter of the sunken court: the move it is making, and what all of them do.
import { type CourtId, EMPRESS_RAGE } from '../data/court-wild.ts';
import { COURT } from '../data/tide.ts';
import { t, tr } from '../i18n/t.ts';
import type { Member } from '../tide/court.ts';
import type { StatRow } from './sel-card.tsx';

/** `m` is `id`, a guard or in the player's pay. */
export function courtMove(m: Member | undefined, id: CourtId): StatRow {
  const { blow, skills } = COURT[id];
  const now = m?.move && m.move !== 'blow' ? skills[m.move] : blow;
  return {
    label: t`招式`,
    value: tr(now.name),
    tip: () => [
      ...[blow, ...Object.values(skills)].map((d) => `${tr(d.name)} · ${tr(d.note)}`),
      ...(m?.wild && id === 'QE' ? [t`生命低于 ${Math.round(EMPRESS_RAGE * 100)}% 后才会召来巨鲲`] : []),
    ],
  };
}
