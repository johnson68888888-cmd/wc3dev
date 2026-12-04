// Template entry: WebGPU check, sim + view + HUD wiring, input -> commands, frame loop, debug handle.
import { createInput } from '@wc3dev/input';
import { BINDINGS } from './data/bindings.ts';
import { hud, mountHud, mountUnsupported } from './hud.tsx';
import { createSim, EV, type Sim } from './sim.ts';
import { createView, type View } from './view.ts';

/** Test hook: cloud / CI browsers have no WebGPU, so `#webgl` runs the WebGPU renderer on its WebGL 2 backend. */
const FORCE_WEBGL = location.hash.includes('webgl');
const root = document.getElementById('hud') as HTMLElement;
const canvas = document.getElementById('view') as HTMLCanvasElement;

if (FORCE_WEBGL || (await hasWebGPU())) await start();
else mountUnsupported(root);

async function hasWebGPU(): Promise<boolean> {
  const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
  return !!gpu && !!(await gpu.requestAdapter());
}

async function start(): Promise<void> {
  const sim = createSim(Date.now() % 100000);
  const view = await createView(canvas, sim, FORCE_WEBGL);
  mountHud(root, () => sim.cmds.push({ t: 'start' }));
  const input = createInput(canvas, BINDINGS);
  const moveTo = (x: number, y: number): void => {
    const p = view.pick(x, y);
    if (p) sim.cmds.push({ t: 'move', x: p.x, z: p.z });
  };
  input.on({ move: (g) => moveTo(g.x, g.y), start: () => sim.cmds.push({ t: 'start' }) });
  let last = performance.now();
  view.renderer.setAnimationLoop((now: number) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    sim.advance(dt);
    present(sim, view);
    view.draw(dt);
  });
  Object.assign(window, { __game: { sim, hash: () => sim.hash() } });
}

/** Sim state and events -> HUD signals and effects; drains the event queue. */
function present(sim: Sim, view: View): void {
  const w = sim.world;
  const e = w.events;
  for (let i = 0; i < e.n; i++) if (e.kind[i] === EV.pickup) view.ring(e.x[i] as number, e.z[i] as number);
  e.clear();
  hud.phase.value = w.phase;
  hud.score.value = w.score;
  hud.time.value = w.time;
}
