// Pick a hole first, then preview and fit one jewel directly from stock.
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { JEWEL_KEYS, type Jewel, MATS } from '../data/forge.ts';
import type { Gear } from '../gear/gear.ts';
import { jewelText } from '../gear/gems.ts';
import { socketCount } from '../gear/jewels.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { report } from './actions.ts';
import { Icon } from './icons/icon.tsx';
import { tick } from './state.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';
export function SocketPicker({ slot, g }: { slot: number; g: Gear }): JSX.Element {
  const [hole, setHole] = useState(0);
  tick.value;
  const count = socketCount(g);
  const current = g.holes?.[hole];
  function choose(jewel: Jewel | null) {
    if (G.hero.items[slot] === g) report(command({ t: 'socket', slot, hole, jewel }));
  }
  const stock = JEWEL_KEYS.filter((k) => G.mats[k] > 0);
  return (
    <>
      <strong>镶嵌 · {count ? '选择宝石孔' : '此装备没有孔'}</strong>
      {count > 0 && (
        <>
          <div class="plans">
            {Array.from({ length: count }, (_, i) => {
              const j = g.holes?.[i];
              return (
                <button type="button" key={i} data-hole={i} aria-pressed={i === hole} onClick={() => setHole(i)}>
                  {i + 1} · {j ? MATS[j] : '空孔'}
                </button>
              );
            })}
          </div>
          {current && (
            <button type="button" onClick={() => choose(null)}>
              免费取下 · {jewelText(g, current)}
            </button>
          )}
          <small>{stock.length ? '库存 · 点击镶嵌，替换时退回原宝石' : '库存没有宝石'}</small>
          {stock.map((k) => {
            const same = current === k;
            return (
              <button
                type="button"
                key={k}
                data-jewel={k}
                aria-disabled={same ? 'true' : undefined}
                onClick={() => {
                  if (!same) choose(k);
                }}
                {...tipHandlers(
                  tipOf(MATS[k], undefined, () => [
                    same ? '当前宝石孔已镶嵌此宝石' : `${jewelText(g, k)} · 点击镶嵌（替换免费退回原宝石）`,
                  ]),
                )}
              >
                <Icon name={`mat:${k}`} />
                {jewelText(g, k)} ×{G.mats[k]}
              </button>
            );
          })}
        </>
      )}
    </>
  );
}
