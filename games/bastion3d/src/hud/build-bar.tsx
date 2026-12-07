// Build bar: one button per building (hotkey, icon, name, cost); hover shows the description. Lit while the build
// menu key has it waiting for a building key.
import type { JSX } from 'preact';
import { canAfford } from '../buildings.ts';
import { costText } from '../cost-text.ts';
import { BDEF, BUILD_ORDER, type BuildingDef, type BuildingKey } from '../data/buildings.ts';
import { place, startPlace } from '../place.ts';
import { focusGame } from './actions.ts';
import { buildingInfo } from './describe.ts';
import { buildKey, hotkey } from './hotkeys.ts';
import { BuildingIcon } from './icons.tsx';
import { buildMenu, hideTip, pressed, refresh, tick, tip } from './state.ts';

function showInfo(key: BuildingKey, e: PointerEvent): void {
  if (e.pointerType !== 'mouse') return;
  const d: BuildingDef = BDEF[key];
  const body = (
    <>
      <b>{d.name}</b>（{buildKey(key)}）<br />
      {costText(d, true)}
      <br />
      {buildingInfo(d)}
    </>
  );
  tip.value = { body, anchor: (e.currentTarget as HTMLElement).getBoundingClientRect() };
}

function BuildButton({ type }: { type: BuildingKey }): JSX.Element {
  const d: BuildingDef = BDEF[type];
  const pick = (): void => {
    startPlace(type);
    refresh();
    focusGame();
  };
  return (
    <button
      type="button"
      class={canAfford(d) ? 'bb' : 'bb poor'}
      data-key={type}
      aria-pressed={pressed(place.key === type)}
      onClick={pick}
      onPointerEnter={(e) => showInfo(type, e)}
      onPointerLeave={hideTip}
    >
      <span class="k">{buildKey(type)}</span>
      <BuildingIcon type={type} />
      {d.name}
      <span class="cost">{costText(d)}</span>
    </button>
  );
}

export function BuildBar(): JSX.Element {
  tick.value;
  const open = buildMenu.value;
  return (
    <div id="build" class={open ? 'open' : undefined} role="toolbar" aria-label="建造">
      <span class="bm" title={open ? `按数字键选建筑，${hotkey('cancel')} 关闭` : '按此键打开建造菜单'}>
        {hotkey('buildMenu')}
      </span>
      {BUILD_ORDER.map((k) => (
        <BuildButton key={k} type={k} />
      ))}
    </div>
  );
}
