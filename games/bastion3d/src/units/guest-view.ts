// Who draws the guests of units/guest.ts: each house hangs its frame here, unit-view.ts calls them all.
type Frame = (gdt: number, a: number) => void;
const FRAMES: Frame[] = [];
/** `gdt`: game seconds since the last picture, `a`: how far it is into the present step. A lab may wrap it. */
export const GUEST_VIEW = {
  frame(gdt: number, a: number): void {
    for (const frame of FRAMES) frame(gdt, a);
  },
};
export function addGuestView(frame: Frame): void {
  FRAMES.push(frame);
}
