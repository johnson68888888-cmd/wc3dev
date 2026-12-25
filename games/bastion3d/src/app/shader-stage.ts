// Compiles the shaders of everything in the scene: at full speed for a waiting player, in short slices behind the menu.
import { compileAhead, warmUp } from '@wc3dev/render';
import type { Light, Mesh, Object3D } from 'three/webgpu';
import { LOAD } from '../data/load.ts';
import { t } from '../i18n/t.ts';
import { post, renderer, scene } from '../render/render.ts';
import { loadTick, playerWaits } from './engine-bridge.ts';

/** Draws every object there is, shown or not, through the game's own passes. */
export const drawScene = (): void => void warmUp(scene, () => post.renderAll());

/** Draws what the player would see now. */
export const drawShown = (): void => post.renderAll();

/** Draws only what hangs below `root` by now, under the scene's lights: modules still loading add stand-ins that wait
 *  for their models. */
export function drawOnly(root: Object3D): () => void {
  const keep = new Set<Object3D>();
  root.traverse((o) => keep.add(o));
  return () => drawKept(keep);
}
/** The same as `drawScene`, `size` objects at a time. */
export function drawParts(size: number): (() => void)[] {
  const bodies: Object3D[] = [];
  scene.traverse((o) => {
    if ((o as Partial<Mesh>).geometry) bodies.push(o);
  });
  return Array.from({ length: Math.ceil(bodies.length / size) }, (_, i) => {
    const keep = new Set(bodies.slice(i * size, (i + 1) * size));
    return () => drawKept(keep);
  });
}
/** A stand-in: its model hasn't come yet, so what would compile is a shader nobody uses. */
function empty(o: Object3D): boolean {
  const { geometry } = o as Partial<Mesh>;
  return !!geometry && !geometry.hasAttribute('position');
}
function drawKept(keep: ReadonlySet<Object3D>): void {
  const masks = new Map<Object3D, number>();
  scene.traverse((o) => {
    if ((!keep.has(o) && !(o as Partial<Light>).isLight) || empty(o)) masks.set(o, o.layers.mask);
  });
  for (const o of masks.keys()) o.layers.mask = 0;
  drawScene();
  for (const [o, mask] of masks) o.layers.mask = mask;
}

export const shaderStage = (): Promise<void> => loadTick(90, t`编译着色器…`);

let rushing = false;
/** From now on without regard for the menu's frame rate. */
export function rushShaders(): void {
  rushing = true;
}

/** Every pipeline compiled so far. */
const kinds = new Set<string>();
/** Compiles what `draw` needs and isn't compiled yet, `slice` ms at a time. */
export function compileShaders(
  draw: () => void,
  pause: () => Promise<void> = shaderStage,
  slice?: number,
): Promise<void> {
  return compileAhead(renderer, draw, {
    ms: () => slice ?? (rushing || playerWaits() ? LOAD.rushMs : LOAD.sliceMs),
    pause,
    kinds,
  });
}

/** `held`: frames are stepped but not drawn. The lab changes its page behind the last picture. */
export const PICTURE = { held: import.meta.env.MODE === 'model-lab' };
