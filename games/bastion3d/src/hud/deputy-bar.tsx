// One click selects the deputy's scope. Build the more expensive blueprint hints only while settings are open.
import type { JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { playerDeputy } from '../ai/control-state.ts';
import { DEPUTY_LEVELS } from '../data/ai.ts';
import { t } from '../i18n/t.ts';
import { closeBuildMenu } from './actions.ts';
import { type DeputyGroup, deputyOptionGroups, planButtons, setDeputy } from './deputy-card.ts';
import { Act } from './parts.tsx';
import { buildMenu, deputyOpen, pressed, refresh, tick } from './state.ts';
import { hideTip, tipHandlers, tipOf } from './tooltip.tsx';

const OPTIONS_TIP = tipHandlers(
  tipOf(t`副官设置`, undefined, () => [t`发展风格、资源保留、英雄私房钱、闲置交还等细项`]),
);

const modes = [0, ...DEPUTY_LEVELS] as const;
const titles = [t`关闭副官`, t`L1　勤务官`, t`L2　蓝图规划师`, t`L3　城建副官`, t`L4　全托管`];
const hints = [
  t`自己管理城建和军队。英雄恢复独立托管设置。`,
  t`自动修理、原址重建，人口将满时补造民居。`,
  t`包含勤务官职责，并按你绘制的蓝图依次施工。`,
  t`自动发展经济、布防、研究和募兵。你指挥部队，英雄托管可单独开启。`,
  t`城建、军队和英雄全部托管。全托管超过半局，不计成就和最佳成绩。`,
];
function OptionRow({ g }: { g: DeputyGroup }): JSX.Element {
  return (
    <div class="deputy-group">
      <span>{g.label}</span>
      <fieldset class="deputy-seg" aria-label={g.label}>
        {g.options.map((o) => (
          <Act
            key={o.val}
            act={g.act}
            data-val={o.val}
            aria-pressed={pressed(o.on)}
            {...tipHandlers(tipOf(g.label, undefined, () => [o.tip]))}
            onClick={() => {
              if (o.on) return;
              hideTip();
              o.run();
              refresh();
            }}
          >
            {o.label}
          </Act>
        ))}
      </fieldset>
    </div>
  );
}

function PlanRow(): JSX.Element {
  return (
    <div class="deputy-group">
      <span>{t`蓝图施工`}</span>
      <div class="deputy-plans">
        {planButtons().map((c) => (
          <Act
            key={c.act}
            act={c.act}
            aria-disabled={c.disabled ? 'true' : undefined}
            aria-pressed={c.on ? 'true' : undefined}
            {...tipHandlers(c.liveTip ? () => ({ live: c.liveTip }) : tipOf(c.name, undefined, () => [c.tip ?? '']))}
            onClick={() => {
              if (c.disabled) return;
              hideTip();
              if (c.act === 'plan') {
                closeBuildMenu();
                deputyOpen.value = false;
              }
              c.run();
              refresh();
            }}
          >
            {c.name}
          </Act>
        ))}
      </div>
    </div>
  );
}

function Settings(): JSX.Element {
  tick.value;
  const d = playerDeputy();
  return (
    <div class="frame deputy-options" id="deputy-options">
      <strong>
        {titles[d.level]}
        {!d.on && t` · 已关闭`}
      </strong>
      {deputyOptionGroups().map((g) => (
        <OptionRow key={g.act} g={g} />
      ))}
      {d.level >= 2 && <PlanRow />}
    </div>
  );
}

export function DeputyBar(): JSX.Element {
  tick.value;
  const d = playerDeputy();
  const open = deputyOpen.value;
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => {
      if (!bar.current?.contains(e.target as Node)) deputyOpen.value = false;
    };
    document.addEventListener('click', outside, true);
    return () => document.removeEventListener('click', outside, true);
  }, [open]);
  return (
    <div ref={bar} class="strip frame deputy-bar">
      <strong>{t`副官`}</strong>
      <fieldset class="deputy-levels" aria-label={t`副官等级`}>
        {modes.map((level) => (
          <Act
            key={level}
            act="deputyLevel"
            data-level={level}
            aria-pressed={pressed((d.on ? d.level : 0) === level)}
            {...tipHandlers(tipOf(titles[level], undefined, () => [hints[level]]))}
            onClick={() => {
              hideTip();
              if (level < 2 && buildMenu.value === 'blueprint') closeBuildMenu();
              setDeputy(level);
              refresh();
            }}
          >
            {level ? `L${level}` : t`关`}
          </Act>
        ))}
      </fieldset>
      <Act
        act="deputyOptions"
        aria-label={t`副官设置`}
        aria-expanded={open}
        {...OPTIONS_TIP}
        onClick={() => {
          deputyOpen.value = !open;
        }}
      >
        <i />
      </Act>
      {open && <Settings />}
    </div>
  );
}
