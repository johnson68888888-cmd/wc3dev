// Frame cost as the player gets it: intervals between animation frames of the running game loop (what perfHud shows).

/** The parts of a three renderer frameCost reads: the draw stats of the last frame. */
export interface FrameCostSource {
  info: { render: { drawCalls: number; triangles: number } };
}

export interface FrameCost {
  /** Mean and worst frame interval, ms, after the first `warm` frames. */
  ms: number;
  max: number;
  /** Triangles and draw calls of the last frame. */
  tris: number;
  calls: number;
}

/** Measures `frames` intervals of the loop that is already running (never draws itself: extra draws queue behind the
 *  loop's own and read 4-10x slow); the first `warm` are dropped. Same clock as the HUD's frame ms. */
export async function frameCost(r: FrameCostSource, frames: number, warm = 5): Promise<FrameCost> {
  const ts: number[] = [];
  let last = await new Promise<number>((res) => requestAnimationFrame(res));
  while (ts.length < frames) {
    const now = await new Promise<number>((res) => requestAnimationFrame(res));
    ts.push(now - last);
    last = now;
  }
  const t = ts.slice(warm);
  const { triangles: tris, drawCalls: calls } = r.info.render;
  return { ms: t.reduce((x, y) => x + y, 0) / t.length, max: Math.max(...t), tris, calls };
}
