// Tooltip placement (pure): above or below an element, or beside the pointer, always inside the viewport.

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
export interface Size {
  w: number;
  h: number;
}
export interface TipPos {
  x: number;
  y: number;
}

/** Keeps [v, v + len] inside [m, room - m]; a box larger than the room sticks to the start edge. */
function fit(v: number, len: number, room: number, m: number): number {
  return Math.max(m, Math.min(v, room - len - m));
}

/** `after` when the box fits after the anchor or not before it either, else `before`; then clamped. */
function side(before: number, after: number, len: number, room: number, m: number, preferAfter: boolean): number {
  const fitsBefore = before >= m;
  const fitsAfter = after + len <= room - m;
  const useAfter = preferAfter ? fitsAfter || !fitsBefore : !fitsBefore && fitsAfter;
  return fit(useAfter ? after : before, len, room, m);
}

/** Above the element (below when there is no room above), left-aligned with it; `gap` px from it and the edges. */
export function placeAtBox(a: Box, size: Size, view: Size, gap: number, out: TipPos = { x: 0, y: 0 }): TipPos {
  out.x = fit(a.left, size.w, view.w, gap);
  out.y = side(a.top - gap - size.h, a.bottom + gap, size.h, view.h, gap, false);
  return out;
}

/** Below-right of the pointer, `off` px away; flips left / above near the right / bottom edge; `gap` from edges.
 *  Writes into `out` (per-frame callers pass a kept one). */
export function placeAtPoint(
  px: number,
  py: number,
  size: Size,
  view: Size,
  off: number,
  gap: number,
  out: TipPos = { x: 0, y: 0 },
): TipPos {
  out.x = side(px - off - size.w, px + off, size.w, view.w, gap, true);
  out.y = side(py - off - size.h, py + off, size.h, view.h, gap, true);
  return out;
}
