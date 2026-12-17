// Promotion review and a separate confirmation for the orange piece that will be consumed.
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { PROMOTE } from '../data/forge.ts';
import { LEGEND, type LegendKey } from '../data/legend.ts';
import { Q, QUALITY } from '../data/quality.ts';
import { type Gear, gearName } from '../gear/gear.ts';
import { candidates, canOffer } from '../gear/promote.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { report } from './actions.ts';
import { legendText } from './legend-text.ts';
import { tick } from './state.ts';

interface Props {
  slot: number;
  g: Gear;
  close: () => void;
}

export function Promote({ slot, g, close }: Props): JSX.Element {
  tick.value;
  const [mode, setMode] = useState<'legend' | 'imprint'>('legend');
  const [item, choose] = useState<Gear | null>(null);
  const cost = PROMOTE[g.q];
  const orange = g.q === Q.purple;
  const confirm = (legend?: LegendKey, donor?: Gear) => {
    if (G.hero.items[slot] !== g) return close();
    const reason = command({
      t: 'promote',
      slot,
      legend,
      sacrifice: donor ? G.hero.items.indexOf(donor) : undefined,
      confirmed: !!donor,
    });
    if (reason) report(reason);
    else close();
  };
  const pool = candidates(g);
  const donors = G.hero.items.filter((x): x is Gear => !!x && typeof x === 'object' && canOffer(x));
  return (
    <>
      <strong>升品 · {gearName(g)}</strong>
      {!cost || g.art || g.set || g.grow !== undefined || g.ate || g.ink ? (
        <small>仅限普通蓝紫装，请先完成铭刻。</small>
      ) : (
        <>
          <small>
            {QUALITY[g.q].grade} → {QUALITY[g.q + 1].grade} · 升品石 {G.mats.essence} / {cost}，保留原词条并抬档
          </small>
          {!orange ? (
            <button type="button" data-rise="" onClick={() => confirm()}>
              确认升至史诗
            </button>
          ) : mode === 'legend' ? (
            <>
              {pool.length === 0 && <small>该部位暂无传奇，请选择刻印</small>}
              {pool.map((k) => (
                <button type="button" key={k} data-legend={k} onClick={() => confirm(k)}>
                  {LEGEND[k].name} · {legendText(k)}
                </button>
              ))}
              <button type="button" data-imprint="" onClick={() => setMode('imprint')}>
                传奇刻印 · 选择祭品
              </button>
            </>
          ) : item && donors.includes(item) ? (
            <>
              <small>将永久失去 {gearName(item)}，退回镶嵌物。</small>
              <button type="button" data-sacrifice="" onClick={() => confirm(item.leg, item)}>
                确认献祭并刻印
              </button>
              <button type="button" onClick={() => choose(null)}>
                重新选择
              </button>
            </>
          ) : (
            <>
              {!donors.length && <small>没有可用的未锁定橙装</small>}
              {donors.map((d) => (
                <button type="button" key={G.hero.items.indexOf(d)} data-donor="" onClick={() => choose(d)}>
                  {gearName(d)} · {legendText(d.leg as LegendKey)}
                </button>
              ))}
              <button type="button" onClick={() => setMode('legend')}>
                返回
              </button>
            </>
          )}
        </>
      )}
    </>
  );
}
