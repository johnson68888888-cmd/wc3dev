// WC3 command card for selected soldiers: move, stop, hold, attack, patrol; a point order then waits for a target.
import type { JSX } from 'preact';
import { input } from '../camera.ts';
import { giveOrder } from './actions.ts';
import { hotkey, ORDER_KEYS } from './hotkeys.ts';
import { Act } from './parts.tsx';
import { aim, pressed } from './state.ts';

function AimHint(): JSX.Element | null {
  const kind = aim.value;
  if (!kind) return null;
  const where = kind === 'attack' ? '地面或僵尸' : '地面';
  const cancel = input.pointer.touch ? '' : `，右键 / ${hotkey('cancel')} 取消`;
  return (
    <div class="sub aim-hint">
      点击{where}下令{cancel}
    </div>
  );
}

export function CommandCard(): JSX.Element {
  return (
    <>
      <div class="acts cmds">
        {ORDER_KEYS.map(([kind, name]) => (
          <Act
            key={kind}
            act="order"
            data-order={kind}
            aria-pressed={pressed(aim.value === kind)}
            onClick={() => giveOrder(kind)}
          >
            {name}
            <span class="hk">（{hotkey(kind)}）</span>
          </Act>
        ))}
      </div>
      <AimHint />
    </>
  );
}
