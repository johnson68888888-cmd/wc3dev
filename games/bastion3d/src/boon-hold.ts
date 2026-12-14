// Soft pause while the dawn decree 3-choice is up (pref pauseOnBoon): the view stops stepping the sim, the saved speed
// is untouched, and picking a card lets the game run on. No DOM-bound imports, so the rule stays testable in Node.

export interface BoonHoldState {
  pref: boolean;
  offered: boolean;
  over: boolean;
  replay: boolean;
}

/** Whether the sim waits for a decree pick: pref on, an offer up, a live game (a replay plays as recorded). */
export function boonHold(s: Readonly<BoonHoldState>): boolean {
  return s.pref && s.offered && !s.over && !s.replay;
}

/** The speed the view steps the sim at: the session speed, or 0 while a decree pick holds the game. */
export function simSpeed(speed: number, s: Readonly<BoonHoldState>): number {
  return boonHold(s) ? 0 : speed;
}

/** Keys that pick the nth card (0-based): the digit row and the numpad 1–3. */
export function boonKeyIndex(code: string): number {
  const m = /^(?:Digit|Numpad)([1-3])$/.exec(code);
  return m ? Number(m[1]) - 1 : -1;
}
