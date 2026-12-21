// The dawn reclaim (design/gear.md 地面装备回收): by day, with enough low gear on the ground, one non-blocking button
// salvages it all into materials and says what it paid.
import type { JSX } from 'preact';
import type { MatCost } from '../data/forge.ts';
import { LOOT } from '../data/loot.ts';
import { QUALITY } from '../data/quality.ts';
import { addYield, reclaimable, reclaimCount } from '../gear/reclaim.ts';
import { t } from '../i18n/t.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { focusGame, report } from './actions.ts';
import { matCostText } from './gear-text.ts';
import { Icon } from './icons/icon.tsx';
import { msg, SESSION } from './state.ts';
import { hideTip, tipHandlers, tipOf } from './tooltip.tsx';

/** What the reclaim would pay now, e.g. '精铁 14、铭刻石 2'. */
function reclaimYield(): string {
  const sum: MatCost = {};
  for (const d of G.loot.drops) if (reclaimable(d)) addYield(sum, d.gear.q);
  return matCostText(sum);
}

function reclaimNow(): void {
  hideTip();
  const n = reclaimCount();
  const paid = reclaimYield();
  const why = command({ t: 'reclaim' });
  report(why);
  if (!why) msg(t`回收了地上 ${n} 件低级装备：${paid}`, 'good');
  focusGame();
}

/** Shown by day while at least LOOT.reclaimMin drops can be reclaimed (never in a replay). */
export function ReclaimButton(): JSX.Element | null {
  if (!SESSION.started || SESSION.replay || G.night || G.over || !G.founded) return null;
  const n = reclaimCount();
  if (n < LOOT.reclaimMin) return null;
  const top = QUALITY[LOOT.reclaimQ]?.name[0] ?? '';
  return (
    <button
      type="button"
      id="reclaim"
      class="hud bev"
      data-act="reclaim"
      onClick={reclaimNow}
      {...tipHandlers(
        tipOf(t`一键回收地面低级装`, undefined, () => [
          t`地上 ${n} 件${top}色及以下的装备按分解规则折成材料：${reclaimYield()}`,
          t`套装、传奇、成长、锁定装备和英雄刚丢下的装备不回收`,
        ]),
      )}
    >
      <Icon name="stat:mats" />
      <b>{t`回收地面低级装`}</b>
      <small>{t`${n} 件`}</small>
    </button>
  );
}
