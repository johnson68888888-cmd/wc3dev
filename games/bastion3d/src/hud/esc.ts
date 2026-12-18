// Esc precedence: the one thing a press of the cancel key undoes, picked from what is open or active.

/** What is open or active when Esc is pressed. `popover`: e.g. the top bar 设置; `screen`: the start menu or the end
 *  screen covers the game. */
export interface EscState {
  gameMenu: boolean;
  popover: boolean;
  screen: boolean;
  drag: boolean;
  place: boolean;
  aim: boolean;
  /** a forge mode is on (hero inventory clicks forge) */
  forge: boolean;
  /** an inventory drawer (materials, ready tools, wish) is open */
  drawer: boolean;
  msgLog: boolean;
  talent: boolean;
  buildMenu: boolean;
  queued: boolean;
  selected: boolean;
}
export type EscStep =
  | 'closeMenu'
  | 'popover'
  | 'none'
  | 'drag'
  | 'place'
  | 'aim'
  | 'forge'
  | 'drawer'
  | 'msgLog'
  | 'talent'
  | 'buildMenu'
  | 'queue'
  | 'select'
  | 'openMenu';

/** Closes the topmost overlay first; then cancels what is in hand (placement before aim), closes panels, trims a
 *  training queue, deselects; only with nothing left to cancel does Esc open the game menu. */
export function escStep(s: EscState): EscStep {
  if (s.gameMenu) return 'closeMenu';
  if (s.popover) return 'popover';
  if (s.screen) return 'none';
  if (s.drag) return 'drag';
  if (s.place) return 'place';
  if (s.aim) return 'aim';
  if (s.forge) return 'forge';
  if (s.drawer) return 'drawer';
  if (s.msgLog) return 'msgLog';
  if (s.talent) return 'talent';
  if (s.buildMenu) return 'buildMenu';
  if (s.queued) return 'queue';
  if (s.selected) return 'select';
  return 'openMenu';
}

/** A menu (the in-game one or the start menu) covers the game: game hotkeys do nothing, only Esc still works. */
export const hotkeysBlocked = (gameMenu: string, startMenu: boolean): boolean => gameMenu !== '' || startMenu;
