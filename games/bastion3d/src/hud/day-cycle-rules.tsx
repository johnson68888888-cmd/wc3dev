// Sandbox controls for the length of daylight and darkness.
import type { JSX } from 'preact';
import { DAY_CYCLE_LIMITS, type DayCycle, DEFAULT_DAY_CYCLE, validCycleSeconds } from '../data/rules.ts';
import { t } from '../i18n/t.ts';
import { OptionRow } from './option-row.tsx';
import { rulesChoice, setRulesChoice } from './state.ts';

function setDayCycle(on: boolean): void {
  const { dayCycle: _, ...campaign } = rulesChoice.value;
  setRulesChoice(on ? { ...campaign, dayCycle: { ...DEFAULT_DAY_CYCLE } } : campaign);
}

export function DayCycleSwitch({ enabled }: { enabled: boolean }): JSX.Element {
  const items = [false, true].map((on) => ({
    key: `dayCycle:${on}`,
    name: on ? t`自定昼夜` : t`战役节奏`,
    on: enabled === on,
  }));
  return (
    <OptionRow
      label={t`沙盒昼夜`}
      tip={t`独立设置白天与夜晚秒数，落夜时来一波尸潮。使用独立存档，不计入战役纪录、成就或传承。`}
      attr="rule"
      items={items}
      changed={enabled}
      onPick={(i) => {
        if ((i === 1) !== enabled) setDayCycle(i === 1);
      }}
    />
  );
}

export function CycleDuration({ part, cycle }: { part: keyof DayCycle; cycle: DayCycle }): JSX.Element {
  const label = part === 'day' ? t`白天秒数` : t`夜晚秒数`;
  return (
    <label class="opt-row">
      <span class="opt-name">{label}</span>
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
