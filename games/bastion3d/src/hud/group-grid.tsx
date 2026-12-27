// Scroll long armies without creating a DOM control, listeners and an icon for every offscreen unit.
import { Component, createRef, type JSX } from 'preact';
import type { BuildingDef } from '../data/buildings.ts';
import type { UnitDef } from '../data/units.ts';
import { t } from '../i18n/t.ts';
import { selectKind } from './actions.ts';
import { ControlBadge } from './control-ui.tsx';
import { Icon, type IconName } from './icons/icon.tsx';
import { Act, hpTone } from './parts.tsx';
import { tipHandlers, tipOf } from './tooltip.tsx';

/** One cell of a group grid: icon and health; click keeps only it, Shift-click drops it from the selection, Ctrl-click
 *  keeps every one of its kind. */
export type Cell = {
  id: number;
  def: UnitDef | BuildingDef;
  icon: IconName;
  name: string;
  f: number;
  badge?: number;
  managed?: 'hero' | 'building' | 'soldier';
  /** rank stars of a soldier */
  stars?: number;
  pick: (drop: boolean) => void;
};
/** Health bar steps: cells whose bar moves less than one step skip re-rendering. */
const F_STEPS = 50;
const quantF = (f: number): number => Math.round(Math.min(1, Math.max(0, f)) * F_STEPS);
type CellProps = {
  c: Cell;
  managed: Cell['managed'];
  icon: IconName;
  q: number;
  on: boolean;
  badge: number;
  stars: number;
};
/** One grid button; re-renders only when its icon, health step, badge or active-kind highlight changes. */
class CellButton extends Component<CellProps> {
  override shouldComponentUpdate(n: CellProps): boolean {
    const p = this.props;
    return (
      n.c !== p.c ||
      n.managed !== p.managed ||
      n.icon !== p.icon ||
      n.q !== p.q ||
      n.on !== p.on ||
      n.badge !== p.badge ||
      n.stars !== p.stars
    );
  }
  private readonly click = (e: MouseEvent): void => {
    const { c } = this.props;
    if (e.ctrlKey || e.metaKey) selectKind(c.def);
    else c.pick(e.shiftKey);
  };
  render({ c, q, on, badge, stars }: CellProps): JSX.Element {
    return (
      <Act
        act="unit"
        class={on ? 'u on' : 'u'}
        {...tipHandlers(tipOf(c.name, undefined, () => [t`Shift 点击：移出选择 · Ctrl 点击：只选同类`]))}
        data-kind={c.def.key}
        onClick={this.click}
      >
        <Icon name={c.icon} />
        {c.managed && <ControlBadge kind={c.managed} />}
        {badge ? <b class="badge num">{badge}</b> : null}
        {stars ? <b class="stars">{'★'.repeat(stars)}</b> : null}
        <i class={`hpb ${hpTone(q / F_STEPS)}`} style={{ '--f': q / F_STEPS }} />
      </Act>
    );
  }
}

interface GridProps {
  cells: readonly Cell[];
  active: string | null;
}
function button(c: Cell, active: string | null): JSX.Element {
  return (
    <CellButton
      key={c.id}
      c={c}
      managed={c.managed}
      icon={c.icon}
      q={quantF(c.f)}
      on={c.def.key === active}
      badge={c.badge ?? 0}
      stars={c.stars ?? 0}
    />
  );
}

interface Rows {
  cols: number;
  first: number;
  shown: number;
}

function gap(rows: number): JSX.Element | null {
  return rows ? <i aria-hidden="true" style={{ gridColumn: '1 / -1', gridRow: `span ${rows}` }} /> : null;
}

/** Use the actual track count and stride, including HUD zoom and scrollbar width. One extra row on each side
 * keeps scrolling smooth. Rendering an unrelated statistic does not measure layout. */
class WindowedGrid extends Component<GridProps, Rows> {
  override state: Rows = { cols: 16, first: 0, shown: 5 };
  private readonly grid = createRef<HTMLDivElement>();
  private readonly observer = new ResizeObserver(() => this.measure());
  private stride = 1;

  override componentDidMount(): void {
    this.measure();
    if (this.grid.current) this.observer.observe(this.grid.current);
  }
  override componentWillUnmount(): void {
    this.observer.disconnect();
  }
  private measure(): void {
    const el = this.grid.current;
    if (!el) return;
    const css = getComputedStyle(el);
    const cols = css.gridTemplateColumns.trim().split(/\s+/).length;
    this.stride = Number.parseFloat(css.gridAutoRows) + Number.parseFloat(css.rowGap);
    if (!(this.stride > 0)) return;
    const shown = Math.ceil(el.clientHeight / this.stride) + 3;
    this.setState({ cols, first: this.first(), shown });
  }
  private first(): number {
    return Math.max(0, Math.floor((this.grid.current?.scrollTop ?? 0) / this.stride) - 1);
  }
  private readonly scroll = (): void => {
    const first = this.first();
    if (first !== this.state.first) this.setState({ first });
  };
  override render({ cells, active }: GridProps, { cols, first, shown }: Rows): JSX.Element {
    const rows = Math.ceil(cells.length / cols);
    const from = Math.min(first, Math.max(0, rows - shown));
    const to = Math.min(rows, from + shown);
    const items: JSX.Element[] = [];
    for (let i = from * cols; i < to * cols && i < cells.length; i++) items.push(button(cells[i], active));
    return (
      <div class="ugrid" ref={this.grid} onScroll={this.scroll}>
        {gap(from)}
        {items}
        {gap(rows - to)}
      </div>
    );
  }
}

export function CellGrid(p: GridProps): JSX.Element {
  if (p.cells.length > 96) return <WindowedGrid {...p} />;
  return <div class="ugrid">{p.cells.map((c) => button(c, p.active))}</div>;
}
