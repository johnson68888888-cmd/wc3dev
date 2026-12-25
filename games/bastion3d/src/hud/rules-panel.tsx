// World rules page: one-click presets, then every rule in four groups; a changed rule is marked at its name.
import type { ComponentChildren, JSX } from 'preact';
import { HELL } from '../data/game.ts';
import { customRuleCount, DEFAULT_RULES, RULE_PRESETS, type RuleKey, type RulePreset } from '../data/rules.ts';
import { t } from '../i18n/t.ts';
import { CycleDuration, DayCycleSwitch } from './day-cycle-rules.tsx';
import { EndlessSwitch } from './endless-switch.tsx';
import { Choice } from './lobby-choices.tsx';
import { RuleRow } from './rule-row.tsx';
import { difficulty, mapChoice, pressed, rulesChoice, setMapChoice, setRulesChoice } from './state.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';

function applyPreset(p: RulePreset): void {
  setRulesChoice({ ...p.rules });
  if (p.trees) setMapChoice({ ...mapChoice.value, trees: p.trees });
}

function presetDesc(p: RulePreset): string {
  return difficulty.value === HELL.v ? p.desc.replace(t`9 波`, t`${HELL.waves} 波`) : p.desc;
}
/** The preset the rules match right now, or an empty string. */
export function activePresetKey(): string {
  const r = rulesChoice.value;
  if (r.dayCycle || r.endless) return '';
  const trees = mapChoice.value.trees;
  for (const p of RULE_PRESETS) {
    const matchRules = (Object.keys(DEFAULT_RULES) as RuleKey[]).every(
      (k) => (k === 'waves' && difficulty.value === HELL.v) || r[k] === p.rules[k],
    );
    if (matchRules && (!p.trees || p.trees === trees)) return p.key;
  }
  return '';
}

export function PresetStrip({ compact = false }: { compact?: boolean }): JSX.Element {
  const active = activePresetKey();
  return (
    <fieldset class={compact ? 'presets compact' : 'presets'} aria-label={t`规则预设`}>
      {RULE_PRESETS.map((p) => (
        <button
          type="button"
          class="bev preset-btn"
          key={p.key}
          data-preset={p.key}
          aria-pressed={pressed(active === p.key)}
          {...tipHandlers(tipOf(p.name, undefined, () => [presetDesc(p)]))}
          onClick={() => applyPreset(p)}
        >
          <b>{p.name}</b>
          {!compact && <small>{presetDesc(p)}</small>}
        </button>
      ))}
    </fieldset>
  );
}

function Group({ title, children }: { title: string; children: ComponentChildren }): JSX.Element {
  return (
    <section class="rule-group">
      <header class="lcard-head">
        <h3>{title}</h3>
      </header>
      {children}
    </section>
  );
}

const rows = (...keys: RuleKey[]): JSX.Element[] => keys.map((k) => <RuleRow key={k} k={k} />);

function TimeGroup(): JSX.Element {
  const r = rulesChoice.value;
  const cycle = r.dayCycle;
  return (
    <Group title={t`时长与波次`}>
      {difficulty.value === HELL.v && <EndlessSwitch />}
      {!r.endless && rows('waves')}
      <DayCycleSwitch enabled={!!cycle} />
      {cycle ? (
        <>
          <CycleDuration part="day" cycle={cycle} />
          <CycleDuration part="night" cycle={cycle} />
        </>
      ) : (
        rows('firstWave', 'waveGap', 'nightLen')
      )}
    </Group>
  );
}

function ResetRules(): JSX.Element {
  const count = customRuleCount(rulesChoice.value, mapChoice.value.trees, difficulty.value);
  return (
    <button
      type="button"
      class="bev"
      id="b-rules-reset"
      aria-disabled={count === 0 ? 'true' : undefined}
      {...tipHandlers(() => ({
        rich: {
          title: t`恢复默认规则`,
          need: count === 0 ? t`当前所有规则均为默认值` : undefined,
          lines: count > 0 ? [t`重置 ${count} 项自定义规则`] : [],
        },
      }))}
      onClick={() => {
        if (!count) return;
        setRulesChoice({ ...DEFAULT_RULES });
        setMapChoice({ ...mapChoice.value, trees: 'normal' });
      }}
    >
      {count > 0 ? t`恢复默认 (${count})` : t`已为默认`}
    </button>
  );
}

export function RulesPane(): JSX.Element {
  const r = rulesChoice.value;
  return (
    <div class="rules-pane">
      <div class="rules-top">
        <PresetStrip />
        <ResetRules />
      </div>
      <div class="rules-cols">
        <div>
          <TimeGroup />
          <Group title={t`资源与森林`}>
            <Choice field="trees" />
            {rows('woodPerTree', 'startGold', 'startWood', 'incomeMul')}
          </Group>
        </div>
        <div>
          <Group title={t`建造与领土`}>{rows('terrMul', 'buildSpeed', 'fireSpread')}</Group>
          <Group title={t`战斗与掉落`}>
            {rows('allies', 'startRangers', 'campMul', 'heroXpMul', 'zombieHp', 'lootRate')}
            {!r.endless && rows('horde')}
          </Group>
        </div>
      </div>
    </div>
  );
}
