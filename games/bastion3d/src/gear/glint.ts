// Glint tick over items on the ground: only drops on screen emit, at most `cap` per tick. View only, no allocation.
import { inView } from '../render/in-view.ts';

/** Calls emit(x, z) for each drop within `seen` m of the view, up to `cap`; returns how many were emitted. */
export function glintDrops(
  drops: readonly { x: number; z: number }[],
  seen: number,
  emit: (x: number, z: number) => void,
  cap: number,
): number {
  let n = 0;
  for (let i = 0; i < drops.length && n < cap; i++) {
    const d = drops[i];
    if (!inView(d.x, d.z, seen)) continue;
    emit(d.x, d.z);
    n++;
  }
  return n;
}
