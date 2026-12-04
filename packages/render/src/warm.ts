// Pipeline warm-up: one frame with every object shown and unculled, so shaders compile behind the loading screen.
import type { Object3D } from 'three/webgpu';

/**
 * Shows every hidden object under `root` and turns frustum culling off, calls `draw` (the game's normal frame
 * render, so the main, shadow and post passes all build their pipelines for their real targets), then restores both
 * flags. Without it, the first wave or effect that appears compiles its shaders mid-game (a hitch per pipeline).
 * `renderer.compileAsync` is no substitute: it compiles for the screen target only, not post / shadow passes.
 * Call before the frame loop starts; objects created later are not covered. Returns the number of hidden objects.
 */
export function warmUp(root: Object3D, draw: () => void): number {
  const hidden: Object3D[] = [];
  const culled: Object3D[] = [];
  root.traverse((o) => {
    if (!o.visible) hidden.push(o);
    if (o.frustumCulled) culled.push(o);
  });
  for (const o of hidden) o.visible = true;
  for (const o of culled) o.frustumCulled = false;
  try {
    draw();
  } finally {
    for (const o of hidden) o.visible = false;
    for (const o of culled) o.frustumCulled = true;
  }
  return hidden.length;
}
