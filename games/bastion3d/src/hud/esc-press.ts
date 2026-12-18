// The cancel key (Esc): reads what is open or active, then does the one step esc.ts picks.

import { cancelPlace, place } from '../buildings/place.ts';
import { selectNone } from '../input/picking.ts';
import { sel } from '../input/selection.ts';
import { G } from '../sim/game-state.ts';
import { cancelLastQueued, closeBuildMenu, hasQueued, takeAim } from './actions.ts';
import { type EscStep, escStep } from './esc.ts';
import { closeHeroDrawer } from './forge-panel.tsx';
import { escGameMenu, openGameMenu } from './game-menu.tsx';
import { takeForge } from './hero-actions.ts';
import { cancelDrag, dragging } from './inv-drag.ts';
import { toggleMsgLog } from './msg-log.tsx';
import {
  aim,
  buildMenu,
  deputyOpen,
  endResult,
  forgeMode,
  gameMenu,
  heroDrawer,
  menuOpen,
  msgLogOpen,
  pendingTalent,
} from './state.ts';

const openPopover = (): HTMLElement | null => document.querySelector<HTMLElement>('[popover]:popover-open');

const DO: Record<EscStep, () => unknown> = {
  closeMenu: escGameMenu,
  popover: () => {
    if (deputyOpen.value) deputyOpen.value = false;
    else openPopover()?.hidePopover();
  },
  none: () => undefined,
  drag: cancelDrag,
  place: cancelPlace,
  aim: takeAim,
  forge: takeForge,
  drawer: closeHeroDrawer,
  msgLog: toggleMsgLog,
  talent: () => {
    pendingTalent.value = null;
  },
  buildMenu: closeBuildMenu,
  queue: cancelLastQueued,
  select: selectNone,
  openMenu: openGameMenu,
};

export function escPress(): void {
  const step = escStep({
    gameMenu: gameMenu.value !== '',
    popover: deputyOpen.value || openPopover() !== null,
    screen: menuOpen.value || endResult.value !== null,
    drag: dragging(),
    place: !!place.key && G.founded,
    aim: !!aim.value,
    forge: forgeMode.value !== '',
    drawer: heroDrawer.value !== '',
    msgLog: msgLogOpen.value,
    talent: pendingTalent.value !== null,
    buildMenu: !!buildMenu.value,
    queued: hasQueued(),
    selected: sel.units.size > 0 || sel.bs.size > 0 || sel.z !== null,
  });
  DO[step]();
}
