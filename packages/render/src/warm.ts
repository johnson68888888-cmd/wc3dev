// Pipeline warm-up: one frame with every object shown and unculled, so shaders compile behind the loading screen.
import type { Object3D, WebGPURenderer } from 'three/webgpu';

/** Whether `o` is drawn: it and every ancestor up to `root` are visible. */
function shownIn(o: Object3D, root: Object3D): boolean {
  for (let p: Object3D | null = o; p; p = p === root ? null : p.parent) if (!p.visible) return false;
  return true;
}

/**
 * Shows every hidden object under `root` and turns frustum culling off, calls `draw` (the game's normal frame
 * render, so the main, shadow and post passes all build their pipelines for their real targets), then restores both
 * flags. Without it, the first wave or effect that appears compiles its shaders mid-game (a hitch per pipeline).
 * Lights stay as they are: the set of lights shown is part of every lit pipeline's key, so a hidden light lit for
 * the warm-up would leave every pipeline compiled for a light set play never uses (all recompiled when first drawn).
 * No `PassNode.compileAsync` before the draw: it hangs CI's software GPU on the boss page (docs/notes/three.md).
 * Call before the frame loop starts; objects created later are not covered. Returns the number of hidden objects.
 */
export function warmUp(root: Object3D, draw: () => void): number {
  const hidden: Object3D[] = [];
  const culled: Object3D[] = [];
  const dark: [Object3D, boolean][] = [];
  root.traverse((o) => {
    if (!o.visible) hidden.push(o);
    if (o.frustumCulled) culled.push(o);
    if ((o as { isLight?: boolean }).isLight && !shownIn(o, root)) dark.push([o, o.visible]);
  });
  for (const o of hidden) o.visible = true;
  for (const [o] of dark) o.visible = false;
  for (const o of culled) o.frustumCulled = false;
  try {
    draw();
  } finally {
    for (const o of hidden) o.visible = false;
    for (const [o, v] of dark) o.visible = v;
    for (const o of culled) o.frustumCulled = true;
  }
  return hidden.length;
}

/** Resolves once the GPU has run everything submitted. The browser compiles a warm-up's shaders after its draw call
 *  returns (18 s on a first launch): await this before leaving the loading screen, or the first seconds of play freeze.
 *  Resolves at once on the WebGL backend. */
export async function gpuIdle(renderer: WebGPURenderer): Promise<void> {
  await (renderer.backend as { device?: GPUDevice }).device?.queue.onSubmittedWorkDone();
}
