// Pauses a live game when the tab is hidden or the window loses focus; it stays paused until the player resumes.
// No DOM-bound imports: main.ts injects the game hooks, so the decision stays testable in Node.

export interface FocusPauseState {
  pref: boolean;
  started: boolean;
  replay: boolean;
  speed: number;
}
export interface FocusPauseHooks {
  state(): FocusPauseState;
  /** The pause key's path (it keeps the prior speed in the prefs, so the pause key resumes at it). */
  pause(): void;
  /** Back on the page while still paused. */
  remind(): void;
}

/** Whether losing focus should pause: pref on, a live game running (not a replay, not already paused). */
export function shouldFocusPause(s: Readonly<FocusPauseState>): boolean {
  return s.pref && s.started && !s.replay && s.speed > 0;
}

let hooks: FocusPauseHooks | null = null;
let pausedByBlur = false;

/** Page hidden or window blurred. */
export function focusLost(): void {
  if (!hooks || !shouldFocusPause(hooks.state())) return;
  pausedByBlur = true;
  hooks.pause();
}

/** Back on the page: remind the player the game was paused for them. */
export function focusBack(): void {
  if (!hooks || !pausedByBlur) return;
  pausedByBlur = false;
  if (hooks.state().speed === 0) hooks.remind();
}

/** Window blur / focus; page visibility comes through session.ts's visibilitychange listener. */
export function initFocusPause(h: FocusPauseHooks): void {
  hooks = h;
  window.addEventListener('blur', focusLost);
  window.addEventListener('focus', focusBack);
}
