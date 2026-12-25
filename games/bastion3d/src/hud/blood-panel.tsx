// Explicit payment confirmation, including the exact outcome of cleansing a backlash.
import type { JSX } from 'preact';
import { BLOOD } from '../data/forge.ts';
import { bloodCheck } from '../gear/blood.ts';
import type { Gear } from '../gear/gear.ts';
import { gearName } from '../gear/gear.ts';
import { t } from '../i18n/t.ts';
import { command } from '../sim/commands.ts';
import { reasonText } from '../sim/reason.ts';
import { report } from './actions.ts';
import { pctOf } from './format.ts';
import { bloodLabel } from './gear-text.ts';
import { tick } from './state.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';

/** The chance left for a backlash. */
const ODDS = pctOf(1 - BLOOD.quench - BLOOD.grow);
export function BloodPanel({ g, slot, close }: { g: Gear; slot: number; close: () => void }): JSX.Element {
  tick.value;
  const wash = g.blood === 'wither' || g.blood === 'wound';
  const block = bloodCheck(slot, wash);
  const act = () => {
    if (block) return;
    const err = command({ t: 'blood', slot, wash });
    report(err);
    if (!err) close();
  };
  const why = block ? (g.blood && !wash ? t`此装备已血铸` : reasonText(block)) : '';
  const tip = tipOf(wash ? t`洗去反噬` : t`确认血铸`, undefined, () => [
    why || (wash ? t`消耗 ${BLOOD.wash} 颗铭刻石洗去反噬，保留增生词条` : t`消耗 ${BLOOD.cost} 颗升品石进行血铸`),
  ]);
  return (
    <aside class="workshop">
      <strong>{t`血铸 · ${gearName(g)}`}</strong>
      <button type="button" class="dismiss" onClick={close}>
        {t`收起`}
      </button>
      {g.blood ? (
        <span>{bloodLabel[g.blood]}</span>
      ) : (
        <>
          <small>{t`紫装和橙装每件限一次 · 不可重投`}</small>
          <span>{t`${pctOf(BLOOD.quench)} 淬火　随机一条词条提升至 T1`}</span>
          <span>{t`${pctOf(BLOOD.grow)} 增生　额外获得一条词条`}</span>
          <span>{t`${ODDS} 反噬　增生，另受伤 +${pctOf(BLOOD.wound - 1)} 或生命恢复 -${pctOf(1 - BLOOD.wither)}`}</span>
          <small>{t`花 ${BLOOD.wash} 颗铭刻石可洗去反噬，保留增生。`}</small>
        </>
      )}
      {block && <small>{why}</small>}
      <button
        type="button"
        data-blood-confirm=""
        aria-disabled={block ? 'true' : undefined}
        onClick={act}
        {...tipHandlers(tip)}
      >
        {wash ? t`洗去反噬 · ${BLOOD.wash} 颗铭刻石` : t`确认血铸 · ${BLOOD.cost} 颗升品石`}
      </button>
    </aside>
  );
}
