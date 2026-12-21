// Sandbox controls for the length of daylight and darkness.
import type { JSX } from 'preact';
import { DAY_CYCLE_LIMITS, type DayCycle, DEFAULT_DAY_CYCLE, validCycleSeconds } from '../data/rules.ts';
import { t } from '../i18n/t.ts';
import { pressed, rulesChoice, setRulesChoice } from './state.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';

function toggleDayCycle(): void {
  const next = { ...rulesChoice.value };
  if (next.dayCycle) delete next.dayCycle;
  else next.dayCycle = { ...DEFAULT_DAY_CYCLE };
  setRulesChoice(next);
}

export function DayCycleSwitch({ enabled }: { enabled: boolean }): JSX.Element {
  return (
    <div class="rrow">
      <span
        class="rlbl has-tip"
        {...tipHandlers(
          tipOf(t`沙盒昼夜`, undefined, () => [
            t`独立设置白天与夜晚秒数，落夜时来一波尸潮。`,
            t`使用独立存档，不计入战役纪录、成就或传承。`,
          ]),
        )}
      >
        {t`沙盒昼夜`}
      </span>
      <fieldset class="rseg">
        <button type="button" class="bev" data-rule="dayCycle" aria-pressed={pressed(enabled)} onClick={toggleDayCycle}>
          {enabled ? t`已开启 · 恢复战役节奏` : t`启用自定义昼夜`}
        </button>
      </fieldset>
    </div>
  );
}

export function CycleDuration({ part, cycle }: { part: keyof DayCycle; cycle: DayCycle }): JSX.Element {
  const label = part === 'day' ? t`白天秒数` : t`夜晚秒数`;
  return (
    <label class="rrow">
      <span class="rlbl">{label}</span>
      <input
        class="cycle-input"
        type="number"
        min={DAY_CYCLE_LIMITS.min}
        max={DAY_CYCLE_LIMITS.max}
        step={1}
        value={cycle[part]}
        data-cycle={part}
        onChange={(e) => {
          const input = e.currentTarget;
          const draft = input.valueAsNumber;
          const current = rulesChoice.value;
          if (!current.dayCycle) return;
          if (validCycleSeconds(draft))
            setRulesChoice({ ...current, dayCycle: { ...current.dayCycle, [part]: draft } });
          else input.value = String(current.dayCycle[part]);
        }}
      />
      <small>{t`${DAY_CYCLE_LIMITS.min}–${DAY_CYCLE_LIMITS.max} 秒`}</small>
    </label>
  );
}
