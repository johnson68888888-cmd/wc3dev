// Who draws the guests of units/guest.ts: each house hangs its frame here, unit-view.ts calls them all.
type Frame = (gdt: number, a: number) => void;
const FRAMES: Frame[] = [];
/** `gdt`: game seconds since the last picture, `a`: how far it is into the present step. */
export function addGuestView(frame: Frame): void {
  FRAMES.push(frame);
}
export function drawGuests(gdt: number, a: number): void {
  for (const frame of FRAMES) frame(gdt, a);
}
