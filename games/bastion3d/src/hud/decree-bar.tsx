// Top decree bar: once the first dawn decree is picked, one gold-framed badge per decree under the resource strip,
// stacks as ×2 / ×3, hover with the total it gives now and who it reaches (decree-totals.ts).
import type { JSX } from 'preact';
import { BOON_KEYS, BOONS, type BoonKey } from '../data/boons.ts';
import { boonCount } from '../meta/tech-bonuses.ts';
import { decreeTotal } from './decree-totals.ts';
import { Icon, type IconName } from './icons/icon.tsx';
import { type TipContent, tipHandlers } from './tooltip.tsx';

const decreeTip = (k: BoonKey) => (): TipContent => {
  const d = BOONS[k];
  const n = boonCount(k);
  const t = decreeTotal(k);
  return {
    rich: {
      title: d.name,
      sub: { text: `敕令 · ${n} / ${d.max} 层`, tone: 'aura' },
      rows: t.rows,
      lines: [`作用：${t.scope}`],
    },
  };
};

/** The picked decrees in table order; nothing before the first pick. */
export function DecreeBar(): JSX.Element | null {
  const picked = BOON_KEYS.filter((k) => boonCount(k) > 0);
  if (!picked.length) return null;
  return (
    <div id="decrees" class="status">
      {picked.map((k) => (
        <span key={k} class="st aura" data-decree={k} {...tipHandlers(decreeTip(k))}>
          <Icon name={BOONS[k].icon as IconName} />
          {boonCount(k) > 1 && <b class="stk num">×{boonCount(k)}</b>}
        </span>
      ))}
    </div>
  );
}
