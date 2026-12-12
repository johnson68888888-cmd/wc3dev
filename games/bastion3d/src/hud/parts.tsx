// Small pieces of the selection panel: buttons that give focus back to the game, health bars, stat rows, portrait.
import type { ButtonHTMLAttributes, ComponentChildren, JSX } from 'preact';
import { focusGame } from './actions.ts';
import { type Frame, Icon, type IconName } from './icons/icon.tsx';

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

export function hpColor(f: number): string {
  return f > HP_COLOR.high ? 'var(--hp-high)' : f > HP_COLOR.mid ? 'var(--hp-mid)' : 'var(--hp-low)';
}

function HpBar({ f, colored }: { f: number; colored: boolean }): JSX.Element {
  const backgroundColor = colored ? hpColor(f) : undefined;
  return (
    <div class="hp">
      <i style={{ width: `${(f * 100).toFixed(0)}%`, backgroundColor }} />
    </div>
  );
}

/** Regeneration per s as a signed figure, '' when none. */
const perSec = (r: number | undefined): string => (r ? `+${r >= 10 ? Math.round(r) : r.toFixed(1)}/秒` : '');

/** Hit points as numbers over a bar, and the hp regained per s when given. */
export function HpLine({ hp, mhp, regen }: { hp: number; mhp: number; regen?: number }): JSX.Element {
  return (
    <div class="hpline">
      <HpBar f={hp / mhp} colored />
      <span class="num">
        {Math.ceil(hp)} / {Math.round(mhp)}
      </span>
      {!!regen && <span class="regen">{perSec(regen)}</span>}
    </div>
  );
}

/** Mana as numbers over a blue bar, and its regen per s. */
export function ManaLine({ mp, max, regen }: { mp: number; max: number; regen: number }): JSX.Element {
  return (
    <div class="hpline mpline">
      <div class="hp mp">
        <i style={{ width: `${((max > 0 ? mp / max : 0) * 100).toFixed(0)}%` }} />
      </div>
      <span class="num">
        {Math.floor(mp)} / {Math.round(max)}
      </span>
      <span class="regen">{perSec(regen)}</span>
    </div>
  );
}

/** The framed portrait (an icon; red for enemies) next to the panel body. */
export function Portrait({
  icon,
  frame,
  foe,
  children,
}: {
  icon: IconName;
  frame?: Frame;
  foe?: boolean;
  children: ComponentChildren;
}): JSX.Element {
  return (
    <>
      <div class={foe ? 'portrait well foe' : 'portrait well'}>
        <Icon name={icon} frame={frame} />
      </div>
      <div class="info">{children}</div>
    </>
  );
}
