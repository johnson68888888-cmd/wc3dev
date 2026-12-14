// The cancel key (Esc): reads what is open or active, then does the one step esc.ts picks.
import { G } from '../game-state.ts';
import { selectNone } from '../picking.ts';
import { cancelPlace, place } from '../place.ts';
import { sel } from '../selection.ts';
import { cancelLastQueued, hasQueued, takeAim } from './actions.ts';
import { type EscStep, escStep } from './esc.ts';
import { escGameMenu, openGameMenu } from './game-menu.tsx';
import { takeForge, toggleLearnMenu } from './hero-actions.ts';
import { cancelDrag, dragging } from './inv-drag.ts';
import { toggleMsgLog } from './msg-log.tsx';
import { aim, buildMenu, endResult, forgeMode, gameMenu, learnMenu, menuOpen, msgLogOpen } from './state.ts';

const openPopover = (): HTMLElement | null => document.querySelector<HTMLElement>('[popover]:popover-open');

const DO: Record<EscStep, () => unknown> = {
  closeMenu: escGameMenu,
  popover: () => openPopover()?.hidePopover(),
  none: () => undefined,
  drag: cancelDrag,
  place: cancelPlace,
  aim: takeAim,
  forge: takeForge,
  msgLog: toggleMsgLog,
  learn: toggleLearnMenu,
  buildMenu: () => {
    buildMenu.value = false;
  },
  queue: cancelLastQueued,
  select: selectNone,
  openMenu: openGameMenu,
};

export function escPress(): void {
  const step = escStep({
    gameMenu: gameMenu.value !== '',
    popover: openPopover() !== null,
    screen: menuOpen.value || endResult.value !== null,
    drag: dragging(),
    place: !!place.key && G.founded,
    aim: !!aim.value,
    forge: forgeMode.value !== '',
    msgLog: msgLogOpen.value,
    learn: learnMenu.value,
    buildMenu: buildMenu.value,
    queued: hasQueued(),
    selected: sel.units.size > 0 || sel.bs.size > 0 || sel.z !== null,
  });
  DO[step]();
}
