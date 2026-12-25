// Menu trial picker: the trial levels unlocked so far (data/trials.ts) and what each one changes.
import type { JSX } from 'preact';
import { TRIAL_RULE_KEYS, TRIAL_RULES, TRIALS } from '../data/trials.ts';
import { t } from '../i18n/t.ts';
import { legacy, trialPick } from '../meta/legacy.ts';
import { pctOf } from './format.ts';
import { pressed } from './state.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';

/** What trial k changes, in words. */
export function trialText(k: number): string {
  const T = TRIALS;
  const rules = TRIAL_RULE_KEYS.filter((r) => k >= TRIAL_RULES[r].at).map((r) => TRIAL_RULES[r].text);
  const nums = t`僵尸生命 +${pctOf(T.hp * k)}，传承碎片 +${pctOf(T.shards * k)}，掉落物品等级 +${k}（最高 ${T.lvCap} 级）`;
  return rules.length ? t`${nums}；${rules.join(t`，`)}` : nums;
}

/** Menu: no trial or one of the levels unlocked; shown once the first is unlocked. */
export function TrialPanel(): JSX.Element | null {
  const top = legacy.value.trial;
  if (top === 0) return null;
  const levels = Array.from({ length: top + 1 }, (_, k) => k);
  return (
    <fieldset class="trials" aria-label={t`试炼`}>
      <legend>
        {t`试炼`} <small>{t`已解锁 ${top}/${TRIALS.max}`}</small>
      </legend>
      {levels.map((k) => (
        <button
          type="button"
          class="bev"
          key={k}
          data-trial={k}
          aria-label={k ? t`试炼 ${k}` : t`无`}
          aria-pressed={pressed(Math.min(trialPick.value, top) === k)}
          {...tipHandlers(tipOf(k ? trialText(k) : t`普通对局`))}
          onClick={() => {
            trialPick.value = k;
          }}
        >
          {k || t`无`}
        </button>
      ))}
    </fieldset>
  );
}
