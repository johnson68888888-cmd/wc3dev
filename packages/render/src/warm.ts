// Pipeline warm-up: scene pass compiled async, then one frame with everything shown and unculled, at load.
import type { Object3D } from 'three/webgpu';

/** Whether `o` is drawn: it and every ancestor up to `root` are visible. */
function shownIn(o: Object3D, root: Object3D): boolean {
  for (let p: Object3D | null = o; p; p = p === root ? null : p.parent) if (!p.visible) return false;
  return true;
}

/** What `warmUp` draws: the game's frame render, and optionally an async precompile of its main (scene) pass. */
export interface WarmTarget {
  render(): void;
  /** Builds the main pass's pipelines in parallel (`PassNode.compileAsync`, `renderer.compileAsync`). */
  compile?(): Promise<void>;
}

/**
 * Shows every hidden object under `root` and turns frustum culling off, awaits `target.compile()` and calls
 * `target.render()` (the game's normal frame render, so the main, shadow and post passes all build their pipelines
 * for their real targets), then restores both flags. Without it, the first wave or effect that appears compiles its
 * shaders mid-game (a hitch per pipeline). The async precompile builds the scene pass's pipelines in parallel; the
 * render then compiles only the shadow and post ones.
 * Lights stay as they are: the set of lights shown is part of every lit pipeline's key, so a hidden light lit for
 * the warm-up would leave every pipeline compiled for a light set play never uses (all recompiled when first drawn).
 * Call before the frame loop starts; objects created later are not covered. Resolves to the number of hidden objects.
 */
export async function warmUp(root: Object3D, target: WarmTarget): Promise<number> {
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
    await target.compile?.();
    target.render();
  } finally {
    for (const o of hidden) o.visible = false;
    for (const [o, v] of dark) o.visible = v;
    for (const o of culled) o.frustumCulled = true;
  }
  return hidden.length;
}
