// One click selects the deputy's scope. Build the more expensive blueprint hints only while settings are open.
import type { JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { playerDeputy } from '../ai/control-state.ts';
import { DEPUTY_LEVELS } from '../data/ai.ts';
import { closeBuildMenu } from './actions.ts';
import { deputyCmds, setDeputy } from './deputy-card.ts';
import { Act } from './parts.tsx';
import { buildMenu, deputyOpen, pressed, refresh, tick } from './state.ts';
import { hideTip, tipHandlers, tipOf } from './tooltip.tsx';

const modes = [0, ...DEPUTY_LEVELS] as const;
const titles = ['关闭副官', 'L1　勤务官', 'L2　蓝图规划师', 'L3　城建副官', 'L4　全托管'];
const hints = [
  '自己管理城建和军队。英雄恢复独立托管设置。',
  '自动修理、原址重建，人口将满时补造民居。',
  '包含勤务官职责，并按你绘制的蓝图依次施工。',
  '自动发展经济、布防、研究和募兵。你指挥部队，英雄托管可单独开启。',
  '城建、军队和英雄全部托管。全托管超过半局，不计成就和最佳成绩。',
];
const labels: Record<string, string> = {
  deputyStyle: '发展风格',
  deputyKeep: '资源保留',
  privateGold: '英雄私房钱',
  deputyDelay: '闲置交还',
  plan: '蓝图',
  recommend: '防线',
  planAccept: '施工',
};

function Settings(): JSX.Element {
  tick.value;
  const d = playerDeputy();
  return (
    <div class="frame deputy-options" id="deputy-options">
      <strong>
        {titles[d.level]}
        {!d.on && ' · 已关闭'}
      </strong>
      {deputyCmds().map((c) => (
        <div key={c.act}>
          <span>{labels[c.act]}</span>
          <Act
            act={c.act}
            aria-disabled={c.disabled}
            aria-pressed={c.on}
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
        </div>
      ))}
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
      <strong>副官</strong>
      <fieldset class="deputy-levels" aria-label="副官等级">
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
            {level ? `L${level}` : '关'}
          </Act>
        ))}
      </fieldset>
      <Act
        act="deputyOptions"
        aria-label="副官设置"
        aria-expanded={open}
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
