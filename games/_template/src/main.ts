// Template entry: WebGPU check, sim + view + HUD wiring, input -> commands, frame loop, debug handle.
import './style.css';
import './errors.ts';
import { perfHud } from '@wc3dev/devtools';
import { createInput } from '@wc3dev/input';
import { autoQuality, rendererOrStop, runFrames } from '@wc3dev/render';
import type { WebGPURenderer } from 'three/webgpu';
import { BINDINGS } from './data/bindings.ts';
import { hud, mountHud } from './hud.tsx';
import { createSim, EV, type Sim } from './sim.ts';
import { createView, type View } from './view.ts';

const root = document.getElementById('hud') as HTMLElement;
const canvas = document.getElementById('view') as HTMLCanvasElement;
/** Test hook: cloud / CI browsers have no WebGPU adapter, so `#webgl` allows the WebGL 2 backend. */
const loading = document.getElementById('loading') as HTMLElement;
start(await rendererOrStop(canvas, loading, { antialias: true, allowWebGL: location.hash.includes('webgl') }));

function start(renderer: WebGPURenderer): void {
  const sim = createSim(Date.now() % 100000);
  const view = createView(renderer, sim);
  const scale = autoQuality(renderer);
  const perf = perfHud(renderer);
  mountHud(root, () => sim.cmds.push({ t: 'start' }));
  const input = createInput(canvas, BINDINGS);
  const moveTo = (x: number, y: number): void => {
    const p = view.pick(x, y);
    if (p) sim.cmds.push({ t: 'move', x: p.x, z: p.z });
  };
  input.on({ move: (g) => moveTo(g.x, g.y), start: () => sim.cmds.push({ t: 'start' }) });
  runFrames(
    renderer,
    (dt) => {
      sim.advance(dt);
      present(sim, view);
      view.draw(dt);
    },
    { scale, perf, loading },
  );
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
