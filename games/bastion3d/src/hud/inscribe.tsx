// Compare one paid offer against the exact current affix before replacing it.
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { REROLL } from '../data/forge.ts';
import { gearAt, rerollCheck } from '../gear/forge.ts';
import { type Affix, effectiveValue, type Gear, gearName } from '../gear/gear.ts';
import { finalTier } from '../gear/upgrade.ts';
import { t } from '../i18n/t.ts';
import { command } from '../sim/commands.ts';
import { reasonText } from '../sim/reason.ts';
import { report } from './actions.ts';
import { Mat } from './forge-panel.tsx';
import { affixText, gearTip } from './gear-text.ts';
import { carriedIcon } from './icons/carried.ts';
import { Icon } from './icons/icon.tsx';
import { refresh, tick } from './state.ts';
import { hideTip, tipHandlers, tipOf } from './tooltip.tsx';

function entryTip(right: boolean, ink: boolean): () => string[] {
  return () => [
    !right && ink
      ? t`已揭晓候选词条，请先点击「替换」或「保留」`
      : right
        ? t`选中后点击「替换」写入装备`
        : t`选择要重铸的副词条`,
  ];
}

function InscribeFoot({
  ink,
  at,
  pick,
  g,
  reason,
  label,
  commit,
}: {
  ink: Gear['ink'];
  at: number;
  pick: number;
  g: Gear;
  reason: string;
  label: (a: Affix) => string;
  commit: (choice?: number) => void;
}): JSX.Element {
  if (ink) {
    return (
      <>
        <div class="anvil-flow">
          <del>{label(g.aff[at])}</del>→<ins>{label(ink.choices[pick])}</ins>
        </div>
        <div class="anvil-row">
          <small>{t`已支付`}</small>
          <button type="button" data-keep-ink="" onClick={() => commit(-1)}>
            {t`保留`}
          </button>
          <button type="button" data-apply-ink="" onClick={() => commit(pick)}>
            {t`替换`}
          </button>
        </div>
      </>
    );
  }
  const tip = () => [reason ? reasonText(reason) : t`随机揭晓三条，可保留原词条。保留不退石。`];
  return (
    <div class="anvil-row">
      <small>{t`揭晓即扣费`}</small>
      <button
        type="button"
        data-roll=""
        aria-disabled={reason ? 'true' : undefined}
        onClick={() => {
          if (!reason) commit();
        }}
        {...tipHandlers(tipOf(t`铭刻`, undefined, tip))}
      >
        {reason ? reasonText(reason) : t`揭晓`}
      </button>
    </div>
  );
}

export function Inscribe({ g, slot }: { g: Gear; slot: number }): JSX.Element {
  tick.value;
  const [index, select] = useState(g.ink?.index ?? 1);
  const [pick, choose] = useState(0);
  const { ink } = g;
  const at = ink?.index ?? index;
  const reason = ink ? '' : rerollCheck(slot, at);
  const label = (a: Affix) => affixText(a.k, effectiveValue(g, a, at));
  const entry = (a: Affix, i: number, right: boolean) => {
    const locked = !right && !!ink;
    return (
      <button
        type="button"
        key={i}
        class="bev"
        data-inscribe={right ? 'new' : 'old'}
        aria-pressed={right ? i === pick : i === at}
        aria-disabled={locked ? 'true' : undefined}
        onClick={() => {
          if (locked) return;
          if (right) choose(i);
          else select(i);
        }}
        {...tipHandlers(tipOf(right ? t`候选词条` : t`原副词条`, undefined, entryTip(right, !!ink)))}
      >
        {label(a)}
        <small>{a.t ? `T${finalTier(g, a)}` : ''}</small>
      </button>
    );
  };
  function commit(choice?: number) {
    if (gearAt(slot) !== g || g.ink !== ink) return;
    const why = command({ t: 'reroll', slot, index: choice === undefined ? at : undefined, pick: choice });
    hideTip();
    if (why) return report(why);
    choose(0);
    refresh();
  }
  return (
    <>
      <div class="anvil-flow">
        <span data-target="" {...tipHandlers(() => ({ liveItem: () => gearTip(g, '', true) }))}>
          <Icon {...carriedIcon(g)} />
        </span>
        {gearName(g)}
      </div>
      <div class="ink-pair">
        <fieldset aria-label={t`副词条`}>{g.aff.slice(1).map((a, i) => entry(a, i + 1, false))}</fieldset>→
        <fieldset aria-label={t`候选`}>
          {ink ? ink.choices.map((a, i) => entry(a, i, true)) : <Mat id="dust" n={REROLL.cost.dust} />}
        </fieldset>
      </div>
      <InscribeFoot ink={ink} at={at} pick={pick} g={g} reason={reason} label={label} commit={commit} />
    </>
  );
}
