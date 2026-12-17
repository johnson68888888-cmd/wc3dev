// A forge detail panel is bound to one inventory object, never to its previous bag position.

import { signal } from '@preact/signals';
import type { JSX } from 'preact';
import { forgeCheck, gearAt } from '../gear/forge.ts';
import { type Affix, effectiveValue, type Gear, gearName, gearVer } from '../gear/gear.ts';
import { finalTier } from '../gear/upgrade.ts';
import { command } from '../sim/commands.ts';
import { report } from './actions.ts';
import { BloodPanel } from './blood-panel.tsx';
import { affixText } from './gear-text.ts';
import { Promote } from './promote.tsx';
import { SocketPicker } from './socket-picker.tsx';
import { forgeMode, refresh } from './state.ts';
import { hideTip } from './tooltip.tsx';

const target = signal<{ slot: number; g: Gear } | null>(null);
export function openWorkshop(slot: number): void {
  hideTip();
  const g = gearAt(slot);
  const reason = forgeCheck(slot);
  if (!g || reason) {
    report(reason);
    return;
  }
  if (forgeMode.peek() === 'reroll' && g.aff.length < 2) {
    report('noAffix');
    return;
  }
  target.value = { slot, g };
}

export function closeWorkshop(): void {
  target.value = null;
}

export function Workshop(): JSX.Element | null {
  const it = target.value;
  if (!it || !['blood', 'reroll', 'promote', 'socket'].includes(forgeMode.value) || gearAt(it.slot) !== it.g)
    return null;
  const { slot, g } = it;
  if (forgeMode.value === 'blood') return <BloodPanel slot={slot} g={g} close={closeWorkshop} />;
  if (forgeMode.value === 'socket')
    return (
      <aside class="workshop">
        <button type="button" class="dismiss" onClick={closeWorkshop}>
          关闭
        </button>
        <SocketPicker key={slot} slot={slot} g={g} />
      </aside>
    );
  if (forgeMode.value === 'promote')
    return (
      <aside class="workshop">
        <button class="dismiss" type="button" onClick={closeWorkshop}>
          关闭
        </button>
        <Promote key={slot} slot={slot} g={g} close={closeWorkshop} />
      </aside>
    );
  const ink = g.ink;
  const label = (a: Affix) => affixText(a.k, effectiveValue(g, a, 1)) + (a.t ? ` · T${finalTier(g, a)}` : '');
  const act = (index?: number, pick?: number) => {
    const reason = command({ t: 'reroll', slot, index, pick });
    if (reason) report(reason);
    else if (pick !== undefined) closeWorkshop();
    else target.value = { slot, g };
    refresh();
  };
  return (
    <aside class="workshop" key={gearVer(g)}>
      <button class="dismiss" type="button" onClick={closeWorkshop}>
        关闭
      </button>
      <strong>铭刻 · {gearName(g)}</strong>
      <small>{ink ? `替换 ${label(g.aff[ink.index])} · 已支付` : '选择副词条 · 揭晓即消耗 1 颗铭刻石'}</small>
      {(ink ? ink.choices : g.aff.slice(1)).map((a, i) => (
        <button type="button" key={a.k} data-inscribe={i} onClick={() => (ink ? act(undefined, i) : act(i + 1))}>
          {label(a)}
        </button>
      ))}
      {ink && (
        <button type="button" onClick={() => act(undefined, -1)}>
          保留原词条
        </button>
      )}
    </aside>
  );
}
