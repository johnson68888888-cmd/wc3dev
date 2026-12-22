// Who draws the guests of units/guest.ts: the sender hangs its frame here, unit-view.ts calls it.
/** Draws the guests; set by whoever brought them. `gdt`: game seconds since the last picture, `a`: how far it is into
 *  the present step. */
export const GUEST_VIEW = { frame: (_gdt: number, _a: number): void => {} };
