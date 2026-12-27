// Compiles the pipelines of a frame in parallel and in short slices, before the frame is drawn for real.
import { InstancedMesh, type Object3D, type WebGPURenderer } from 'three/webgpu';

/** three 0.188 internals used here; `_renderObjectDirect` runs once per object and pass (main, shadow, post). */
interface Inner {
  backend: {
    isWebGPUBackend?: boolean;
    draw(o: object, info: unknown): void;
    device?: GPUDevice;
    context?: GPUCanvasContext;
    getRenderCacheKey(object: object): string;
  };
  _nodes: {
    nodeFrame: { frameId: number; update(): void };
    updateBefore(object: object): void;
    nodeBuilderCache: Map<number, unknown>;
  };
  _bindings: { has(object: object): boolean; deleteForRender(object: object): void };
  _objects: { get(...args: unknown[]): { initialCacheKey: number } };
  _pipelines: { getForRender(object: unknown, promises?: Promise<void>[] | null): unknown };
  _currentRenderContext: unknown;
  _renderObjectDirect(...args: unknown[]): void;
}

/** How `compileAhead` shares the main thread. */
interface Slices {
  /** ms the next slice may take (an object already begun is finished) */
  ms(): number;
  /** awaited between slices: yield here */
  pause(): Promise<void>;
  /** Pipelines built so far, by three's own keys. With it only one object of each is readied: the others find their
   *  pipeline when they are first drawn, and send their vertices then (about 1 ms each). */
  kinds?: Set<string>;
}

/** `compileAhead` is at work: it does the counting, and marked objects do not wait for their turn. */
let ahead = false;

const AT_ONCE: Slices = { ms: () => Number.POSITIVE_INFINITY, pause: () => Promise.resolve() };

interface Work {
  jobs: Promise<void>[];
  built: WeakSet<object>;
  /** takes the place of the canvas */
  blind?: GPUTexture;
}

/** A pass clears what it draws to, even with nothing drawn: until the returned function is called the canvas is out of
 *  reach, and the picture on it stays. */
function awayFromCanvas({ backend: { device, context } }: Inner, w: Work): () => void {
  if (!device || !context) return () => {};
  context.getCurrentTexture = () => {
    const { width, height } = context.canvas;
    if (w.blind?.width !== width || w.blind.height !== height) {
      w.blind?.destroy();
      const { format, usage } = context.getConfiguration() as GPUCanvasConfiguration;
      w.blind = device.createTexture({
        size: [width, height],
        format,
        usage: usage ?? GPUTextureUsage.RENDER_ATTACHMENT,
      });
    }
    return w.blind;
  };
  // the method of the class shows again
  return () => void Reflect.deleteProperty(context, 'getCurrentTexture');
}

/** three 0.188 counts what an object shares with others when it is first drawn, but takes it off the count whenever
 *  the object goes: one that was never drawn would free the camera's data under those still using it. */
function keepShared({ _bindings }: Inner): void {
  if (Object.hasOwn(_bindings, 'deleteForRender')) return;
  const free = _bindings.deleteForRender;
  _bindings.deleteForRender = (o) => {
    if (_bindings.has(o)) free.call(_bindings, o);
  };
}

/** Runs `draw` with nothing sent to the GPU, building the shaders of objects not in `w.built` until `end`.
 *  True when every object it met is built. */
function buildSlice(r: Inner, draw: () => void, w: Work, end: number, kinds?: Set<string>): boolean {
  const direct = r._renderObjectDirect;
  const pipeline = r._pipelines.getForRender;
  let fresh = 0;
  let all = true;
  r._renderObjectDirect = (...a) => {
    const [object, material, scene, camera, lights, , clipping, pass] = a;
    const o = r._objects.get(object, material, scene, camera, lights, r._currentRenderContext, clipping, pass);
    if (w.built.has(o)) {
      // what its materials depend on (shadow maps, the passes behind a post quad) may hold unbuilt objects
      r._nodes.updateBefore(o);
      return;
    }
    // at least one a slice, so a slow object can't stall the loop
    if (fresh && performance.now() > end) {
      all = false;
      return;
    }
    // the vertex layout is known once its shader exists, which goes with the last object that uses it
    const kind = (): string => o.initialCacheKey + r.backend.getRenderCacheKey(o);
    if (kinds && r._nodes.nodeBuilderCache.has(o.initialCacheKey) && kinds.has(kind())) {
      w.built.add(o);
      r._nodes.updateBefore(o);
      return;
    }
    fresh++;
    direct.apply(r, a);
    w.built.add(o);
    kinds?.add(kind());
  };
  r._pipelines.getForRender = (o, promises) => pipeline.call(r._pipelines, o, promises ?? w.jobs);
  const submit = r.backend.draw;
  r.backend.draw = () => {};
  const canvasBack = awayFromCanvas(r, w);
  // passes and shadow maps draw once per node frame: each slice is its own
  r._nodes.nodeFrame.update();
  ahead = true;
  try {
    draw();
  } finally {
    ahead = false;
    r._renderObjectDirect = direct;
    r._pipelines.getForRender = pipeline;
    r.backend.draw = submit;
    canvasBack();
    r._nodes.nodeFrame.update();
  }
  return all;
}

/**
 * Compiles every pipeline `draw` needs, resolving once all are ready: the browser works on them in parallel, where a
 * plain draw compiles them one after another (bastion3d's first launch: 12.8 s -> 5.9 s). Generating the shader code
 * takes the main thread (bastion3d: 1.8 s), so `slices` can spread it over many frames. Covers the main, shadow and
 * post passes (`renderer.compileAsync` only the main one). Does nothing on the WebGL backend.
 */
export async function compileAhead(renderer: WebGPURenderer, draw: () => void, slices = AT_ONCE): Promise<void> {
  const r = renderer as unknown as Inner;
  if (!r.backend.isWebGPUBackend) return;
  if (slices.kinds) keepShared(r);
  const w: Work = { jobs: [], built: new WeakSet() };
  while (!buildSlice(r, draw, w, performance.now() + slices.ms(), slices.kinds)) await slices.pause();
  await Promise.all(w.jobs);
  w.blind?.destroy();
}

/** Marks `root` and everything below it by now for `compileLate`. New children of a marked object count as marked. */
export function markLate(root: Object3D): void {
  root.traverse((o) => {
    o.userData.late = true;
  });
}

const isLate = (object: Object3D): boolean => !!(object.userData.late || object.parent?.userData.late);

/** ms a frame gives to marked objects it meets for the first time: generating a shader takes 5 to 20 ms, and a boss
 *  with its effects has a hundred. The one begun is finished. */
const LATE_MS = 4;
/** How often a marked object was left out of a frame because others had their turn: still growing, more to come. */
export const LATE = { waited: 0 };

/** A hidden batch uses the same render and shadow passes as live objects, without submitting geometry.
 * Poll once before drawing. Release only after a complete pass with no skipped objects and no pending pipelines. */
interface WarmBatch {
  seen: boolean;
  skipped: boolean;
  pending: number;
}
const warming = new WeakMap<Object3D, WarmBatch>();

/** Temporarily include even empty or offscreen pools. Pass true when a live effect must take over immediately. */
export function warmLate(root: Object3D): (live?: boolean) => boolean {
  const batch: WarmBatch = { seen: false, skipped: false, pending: 0 };
  const hidden: { o: Object3D; visible: boolean; culled: boolean; count: number }[] = [];
  let done = false;
  root.traverse((o) => {
    const count = o instanceof InstancedMesh ? o.count : 0;
    hidden.push({ o, visible: o.visible, culled: o.frustumCulled, count });
    o.visible = true;
    o.frustumCulled = false;
    if (o instanceof InstancedMesh) o.count = Math.max(1, count);
    o.userData.late = true;
    warming.set(o, batch);
  });
  return (live = false) => {
    if (done) return true;
    done = live || (batch.seen && !batch.skipped && !batch.pending);
    batch.seen = batch.skipped = false;
    if (!done) return false;
    for (const { o, visible, culled, count } of hidden) {
      warming.delete(o);
      o.visible = visible;
      o.frustumCulled = culled;
      if (o instanceof InstancedMesh) o.count = count;
    }
    hidden.length = 0;
    return true;
  };
}

/** Build vertex bindings and pipelines just once per pass without changing which objects cast shadows. */
function prime(r: Inner, direct: Inner['_renderObjectDirect'], args: unknown[], current: object): void {
  const submit = r.backend.draw;
  r.backend.draw = (o, info) => {
    if (o !== current) submit.call(r.backend, o, info);
  };
  try {
    direct.apply(r, args);
  } finally {
    r.backend.draw = submit;
  }
}

/** Marked objects enter the frames one after another. */
function takeTurns(r: Inner): void {
  const direct = r._renderObjectDirect;
  const met = new WeakSet<object>();
  let frame = -1;
  let spent = 0;
  function wait(batch?: WarmBatch): boolean {
    const { frameId } = r._nodes.nodeFrame;
    if (frame !== frameId) spent = 0;
    frame = frameId;
    if (spent < LATE_MS) return false;
    if (batch) batch.skipped = true;
    LATE.waited++;
    return true;
  }
  r._renderObjectDirect = (...a) => {
    const [object, material, scene, camera, lights, , clipping, pass] = a;
    if (ahead || !isLate(object as Object3D)) return direct.apply(r, a);
    const o = r._objects.get(object, material, scene, camera, lights, r._currentRenderContext, clipping, pass);
    const batch = warming.get(object as Object3D);
    if (batch) batch.seen = true;
    if (met.has(o)) {
      if (!batch) direct.apply(r, a);
      return;
    }
    if (wait(batch)) return;
    const from = performance.now();
    if (batch) prime(r, direct, a, o);
    else direct.apply(r, a);
    met.add(o);
    spent += performance.now() - from;
  };
}

/** From now on a marked object that needs a new pipeline is left out of the frame until its shader code had its turn
 *  and the browser has built it in the background. Unmarked ones keep holding up the frame. */
export function compileLate(renderer: WebGPURenderer): void {
  const inner = renderer as unknown as Inner;
  takeTurns(inner);
  const pipelines = inner._pipelines;
  const direct = pipelines.getForRender;
  const jobs: Promise<void>[] = [];
  pipelines.getForRender = (o, promises) => {
    const { object } = o as { object: Object3D };
    // three only asks whether there is a list
    if (promises || !isLate(object)) return direct.call(pipelines, o, promises ?? null);
    const result = direct.call(pipelines, o, jobs);
    const batch = warming.get(object);
    if (!jobs.length) return result;
    if (batch) {
      batch.pending++;
      void Promise.all(jobs).finally(() => {
        batch.pending--;
      });
    }
    jobs.length = 0;
    return result;
  };
}
