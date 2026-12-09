// Small pieces of the selection panel: buttons that give focus back to the game, health bars, stat rows, portrait.
import type { ButtonHTMLAttributes, ComponentChildren, JSX } from 'preact';
import { focusGame } from './actions.ts';
import { statLines } from './describe.ts';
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

/** Label / value rows (attack, range, speed, ...): an aligned cell grid, long values a whole line below it. */
export function StatRows({ rows }: { rows: readonly (readonly [string, string | number])[] }): JSX.Element {
  return (
    <dl class="stats">
      {statLines(rows).map(({ k, segs, wide }) => (
        <div key={k} class={wide ? 'wide' : undefined}>
          <dt>{k}</dt>
          <dd>
            {segs.map((t, i) => (
              // the piece index is the identity
              <span key={i}>{t}</span>
            ))}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Hit points as numbers over a bar. */
export function HpLine({ hp, mhp }: { hp: number; mhp: number }): JSX.Element {
  return (
    <div class="hpline">
      <HpBar f={hp / mhp} colored />
      <span class="num">
        {Math.ceil(hp)} / {mhp}
      </span>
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
