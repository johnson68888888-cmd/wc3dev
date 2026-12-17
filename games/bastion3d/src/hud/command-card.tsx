// WC3 command card: 4 × 4+ icon buttons for the current page (orders, building actions, build menu) with hotkey,
// name and cost; hover shows the description. A point order being aimed shows a hint above the card.
import type { JSX } from 'preact';
import { SKILL, type SkillKey } from '../data/skills.ts';
import { costText } from '../sim/cost-text.ts';
import { focusGame } from './actions.ts';
import type { CardCmd } from './card-cmd.ts';
import { cardPage } from './card-pages.ts';
import { CooldownSweep } from './cooldown.tsx';
import { hotkey } from './hotkeys.ts';
import { Icon } from './icons/icon.tsx';
import { Act } from './parts.tsx';
import { aim, pressed, refresh, tick } from './state.ts';
import { hideTip, type TipContent, tipHandlers } from './tooltip.tsx';

/** Build and train buttons carry the kind of what they make; other commands stay unframed. */
const CMD_FRAME: Readonly<Record<string, 'building' | 'unit' | undefined>> = { place: 'building', train: 'unit' };

function cmdTip(c: CardCmd): TipContent {
  if (c.liveTip) return { live: c.liveTip };
  if (c.item) return { item: c.item };
  return { rich: { title: c.name, hotkey: c.key, cost: c.cost, need: c.need, lines: c.tip ? [c.tip] : [] } };
}

function CardButton({ c }: { c: CardCmd }): JSX.Element {
  const run = (): void => {
    if (c.disabled) return;
    hideTip();
    c.run();
    focusGame();
    refresh();
  };
  return (
    <Act
      act={c.act}
      {...c.data}
      data-key={c.act === 'place' ? c.icon : undefined}
      class={c.poor ? 'poor' : undefined}
      aria-disabled={c.disabled ? 'true' : undefined}
      data-state={c.state}
      aria-pressed={c.on === undefined ? undefined : pressed(c.on)}
      aria-label={c.name}
      data-auto={c.auto === undefined ? undefined : pressed(c.auto)}
      onClick={run}
      onContextMenu={(e) => {
        e.preventDefault();
        if (!c.alt) return;
        c.alt();
        refresh();
      }}
      {...tipHandlers(() => cmdTip(c))}
    >
      {c.key && <span class="k">{c.key}</span>}
      <Icon name={c.icon} frame={CMD_FRAME[c.act]} />
      <span class="nm">{c.name}</span>
      {c.cost && <span class="cost">{costText(c.cost)}</span>}
      {c.sweep && <CooldownSweep {...c.sweep} />}
    </Act>
  );
}

function AimHint(): JSX.Element | null {
  const kind = aim.value;
  if (!kind) return null;
  const what = kind in SKILL ? `施放「${SKILL[kind as SkillKey].name}」` : '下令';
  const where = kind === 'attack' ? '地面或僵尸' : '地面';
  const cancel = `，右键 / ${hotkey('cancel')} 取消`;
  return (
    <div class="aim-hint">
      点击{where}
      {what}
      {cancel}
    </div>
  );
}

export function CommandCard(): JSX.Element {
  tick.value;
  return (
    <div class="card-wrap">
      <AimHint />
      <div id="card" class="well" role="toolbar" aria-label="指令">
        {cardPage().map((c, i) =>
          // slots keep their place across pages, like the WC3 grid
          c ? <CardButton key={i} c={c} /> : <span key={i} class="slot" />,
        )}
      </div>
    </div>
  );
}
