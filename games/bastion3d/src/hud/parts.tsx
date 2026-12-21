// Small pieces of the selection panel: buttons that give focus back to the game, health and mana bars.
import type { ButtonHTMLAttributes, ComponentChildren, JSX } from 'preact';
import { t } from '../i18n/t.ts';
import type { StatBreakdown } from '../units/stat-breakdown.ts';
import { focusGame } from './actions.ts';
import { breakdownRows, type StatFmt } from './stat-tip.ts';
import { type TipContent, tipHandlers } from './tooltip.tsx';

type ActProps = {
  act: string;
  onClick: (e: MouseEvent) => void;
  children: ComponentChildren;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'>;

/** A bevelled panel button (`data-act` for tests); hotkeys keep working after a click. */
export function Act({ act, onClick, children, class: cls, ...rest }: ActProps): JSX.Element {
  const run = (e: MouseEvent): void => {
    onClick(e);
    focusGame();
  };
  return (
    <button type="button" class={cls ? `bev ${cls}` : 'bev'} data-act={act} onClick={run} {...rest}>
      {children}
    </button>
  );
}

/** Health fractions above which a coloured bar is high (green) or mid (amber); below both it is low (red). */
const HP_COLOR = { high: 0.5, mid: 0.25 } as const;

/** The health bar's tone class: high (green), mid (amber) or low (red). */
export const hpTone = (f: number): 'high' | 'mid' | 'low' =>
  f > HP_COLOR.high ? 'high' : f > HP_COLOR.mid ? 'mid' : 'low';

/** A health bar (green, amber when hurt, red when low) with its numbers inside. */
function HpBar({ f, colored, children }: { f: number; colored: boolean; children?: ComponentChildren }): JSX.Element {
  return (
    <div class={colored ? `hp ${hpTone(f)}` : 'hp'}>
      <i style={{ width: `${(f * 100).toFixed(0)}%` }} />
      {children}
    </div>
  );
}

/** Regeneration per s as a signed figure, '' when none. */
const perSec = (r: number | undefined): string =>
  r ? t`${r > 0 ? '+' : '−'}${Math.abs(r) >= 10 ? Math.round(Math.abs(r)) : Math.abs(r).toFixed(1)}/秒` : '';

const REGEN: StatFmt = { dp: 1, unit: t`/秒` };

/** Hit points as numbers over a bar, and the hp regained per s when given (hover: where it comes from). */
export function HpLine({ hp, mhp, regen }: { hp: number; mhp: number; regen?: StatBreakdown }): JSX.Element {
  const tip = regen?.parts.length
    ? (): TipContent => ({ rich: { title: t`生命恢复`, lines: [], rows: breakdownRows(regen, REGEN) } })
    : undefined;
  return (
    <div class="hpline">
      <HpBar f={hp / mhp} colored>
        <span class="num">
          {Math.ceil(hp)} / {Math.round(mhp)}
        </span>
      </HpBar>
      <span class={regen && regen.final < 0 ? 'regen down' : 'regen'} {...(tip ? tipHandlers(tip) : {})}>
        {perSec(regen?.final)}
      </span>
    </div>
  );
}

/** Mana as numbers over a blue bar, and its regen per s. */
export function ManaLine({ mp, max, regen }: { mp: number; max: number; regen: number }): JSX.Element {
  return (
    <div class="hpline mpline">
      <div class="hp mp">
        <i style={{ width: `${((max > 0 ? mp / max : 0) * 100).toFixed(0)}%` }} />
        <span class="num">
          {Math.floor(mp)} / {Math.round(max)}
        </span>
      </div>
      <span class="regen">{perSec(regen)}</span>
    </div>
  );
}
