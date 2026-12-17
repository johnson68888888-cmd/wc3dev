// A forge detail panel is bound to one inventory object, never to its previous bag position.

import type { JSX } from 'preact';
import { gearAt } from '../gear/forge.ts';
import { AutoGear } from './auto-gear.tsx';
import { BloodPanel } from './blood-panel.tsx';
import { closeWorkshop, exitWorkshop, ForgePanel, forgeTarget } from './forge-panel.tsx';
import { Inscribe } from './inscribe.tsx';
import { Promote } from './promote.tsx';
import { Smith } from './smith.tsx';
import { SocketPicker } from './socket-picker.tsx';
import { forgeMode, tick } from './state.ts';

function empty(mode: string): JSX.Element | null {
  if (mode === 'promote')
    return (
      <ForgePanel title="升品">
        <small>请选择蓝装或紫装</small>
      </ForgePanel>
    );
  return mode === 'reroll' ? (
    <ForgePanel title="铭刻">
      <small>请选择有副词条的装备</small>
    </ForgePanel>
  ) : null;
}
export function Workshop(): JSX.Element | null {
  const mode = forgeMode.value;
  if (!mode) return null;
  tick.value;
  if (mode === 'autoGear') return <AutoGear />;
  if (mode === 'smith') return <Smith />;
  const it = forgeTarget.value;
  if (!it || gearAt(it.slot) !== it.g) return empty(mode);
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

  return mode === 'promote' ? (
    <ForgePanel title="升品">
      <Promote key={slot} slot={slot} g={g} close={exitWorkshop} />
    </ForgePanel>
  ) : (
    <ForgePanel title="铭刻">
      <Inscribe key={slot} slot={slot} g={g} />
    </ForgePanel>
  );
}
