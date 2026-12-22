// The 招式 row of a selected field boss: the move he is making, and in its tip what his moves do.
import { SPELLS } from '../data/caldera.ts';
import { HORN_RUSH, STAG_CASTS, THORN_BLOOM, THORN_TIDE } from '../data/thornwood-skills.ts';
import { ZRANK } from '../data/zombies.ts';
import { t } from '../i18n/t.ts';
import { G } from '../sim/game-state.ts';
import type { StatRow } from './sel-card.tsx';

/** The move a field boss is making, and what his moves do. */
export function lordMove(rank: number): StatRow {
  if (rank === ZRANK.stag) {
    const cast = G.stag?.cast ?? -1;
    return {
      label: t`招式`,
      value: cast < 0 ? t`角击` : STAG_CASTS[cast].name,
      tip: () => [
        t`${THORN_TIDE.name} · 身前一条荆棘由近到远破土，刺中的部队眩晕`,
        t`${THORN_BLOOM.name} · 身边一圈荆棘向外炸开，击退部队`,
        t`${HORN_RUSH.name} · 朝人多的地方直线冲撞，撞开部队并破甲`,
        t`击败后可在首领祭坛招募`,
      ],
    };
  }
  const spell = G.furnace?.spell;
  return {
    label: t`招式`,
    value: spell ? SPELLS[spell] : t`重拳`,
    tip: () => [
      t`裂地重击 · 沿直线震裂地面`,
      t`陨火齐落 · 召来三颗巨陨砸下，命中的部队眩晕`,
      t`熔核爆发 · 熔岩向外炸开，击退部队`,
      t`击败后可在首领祭坛招募`,
    ],
  };
}
