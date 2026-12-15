// Deputy handover button, keyboard actions and the small ownership plate shared by portraits and group cells.
import type { JSX } from 'preact';
import { inControlScope, playerDeputy, returnSeconds } from '../ai/control-state.ts';
import { sel } from '../input/selection.ts';
import { command } from '../sim/commands.ts';
import { report } from './actions.ts';
import { hotkey } from './hotkeys.ts';
import { Icon } from './icons/icon.tsx';
import { Act } from './parts.tsx';
import { hideTip, tipHandlers, tipOf } from './tooltip.tsx';

/** null outside the deputy's scope. One player-controlled member makes the whole selection a return. */
function returnSelection(): boolean | null {
  if (!playerDeputy().on) return null;
  let enabled = false;
  for (const o of sel.bs.size ? sel.bs : sel.units) {
    if (!o.alive || !inControlScope(o.f, !('slot' in o))) continue;
    if (!o.ai) return true;
    enabled = true;
  }
  return enabled ? false : null;
}

function toggleControl(): void {
  const ai = returnSelection();
  if (ai === null) return;
  const ids = {
    buildings: [...sel.bs].filter((b) => b.alive && inControlScope(b.f, true)).map((b) => b.id),
    units: [...sel.units].filter((s) => s.alive && inControlScope(s.f, false)).map((s) => s.id),
  };
  hideTip();
  report(command({ t: 'ctl', ids, ai }));
}

export function controlKey(all: boolean, shift: boolean): void {
  if (shift !== all || !playerDeputy().on) return;
  if (all) report(command({ t: 'ctl', ids: 'all', ai: true }));
  else toggleControl();
}

export function ControlButton(): JSX.Element | null {
  const ai = returnSelection();
  if (ai === null) return null;
  const name = ai ? '交还' : '接管';
  const key = hotkey('ctl');
  const tip = tipOf(name, key, () => [
    ai ? '交还 AI，当前指令继续执行' : sel.bs.size ? '接管建筑，保留训练队列' : '接管部队，原地待命',
    `${hotkey('ctlAll')} 全部交还`,
  ]);
  return (
    <Act act="ctl" class="handover" aria-label={name} onClick={toggleControl} {...tipHandlers(tip)}>
      <Icon name={ai ? 'deputy' : 'hold'} />
      {name}
      <kbd class="cap">{key}</kbd>
    </Act>
  );
}

export function returnHint(seconds: number): string {
  if (!Number.isFinite(seconds)) return '不自动交还';
  return seconds ? `闲置 ${seconds} 秒交还` : '闲置立即交还';
}

export function ControlBadge({ kind }: { kind: Parameters<typeof returnSeconds>[0] }): JSX.Element {
  const tip = tipOf('AI 托管中', undefined, () => [`下命令即接管，${returnHint(returnSeconds(kind))}`]);
  return (
    <span class="ai-badge" {...tipHandlers(tip)}>
      托
    </span>
  );
}
