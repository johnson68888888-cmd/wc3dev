// Template entry: WebGPU check, sim + view + HUD wiring, input -> commands, autosave, frame loop, debug handle.
import './style.css';
import './errors.ts';
import { createSaveSlots } from '@wc3dev/core';
import { perfHud } from '@wc3dev/devtools';
import { createInput } from '@wc3dev/input';
import { autoQuality, rendererOrStop, runFrames } from '@wc3dev/render';
import type { WebGPURenderer } from 'three/webgpu';
import { BINDINGS } from './data/bindings.ts';
import { hud, mountHud } from './hud.tsx';
import { loadSave, type Save, saveSim } from './save.ts';
import { createSim, EV, type Sim } from './sim.ts';
import { createView, type View } from './view.ts';

const root = document.getElementById('hud') as HTMLElement;
const canvas = document.getElementById('view') as HTMLCanvasElement;
const loading = document.getElementById('loading') as HTMLElement;
/** autosave when the page is hidden (tab switch, phone lock, close); the menu offers to continue it */
const saves = createSaveSlots<Save>('_template');
const AUTO = 'auto';
start(await rendererOrStop(canvas, loading, { antialias: true }));

function start(renderer: WebGPURenderer): void {
  const sim = createSim(Date.now() % 100000);
  const view = createView(renderer, sim);
  const scale = autoQuality(renderer, { remember: '_template.quality' });
  const perf = perfHud(renderer);
  mountHud(root, {
    start: () => sim.cmds.push({ t: 'start' }),
    resume: async () => {
      const s = await saves.get(AUTO).catch(() => undefined);
      if (s) loadSave(sim, s);
    },
  });
  autosave(sim);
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
  Object.assign(window, { __dbg: { sim, saves, renderer, hash: () => sim.hash() } });
}

/** Sim state and events -> HUD signals and effects; drains the event queue. */
function present(sim: Sim, view: View): void {
  const w = sim.world;
  const e = w.events;
  for (let i = 0; i < e.n; i++) if (e.kind[i] === EV.pickup) view.ring(e.x[i], e.z[i]);
  e.clear();
  hud.phase.value = w.phase;
  hud.score.value = w.score;
  hud.time.value = w.time;
}

function autosave(sim: Sim): void {
  saves.get(AUTO).then(
    (s) => (hud.canResume.value = !!s),
    () => {},
  );
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'hidden') return;
    // a finished round leaves nothing to continue; without storage (sandboxed iframes) there is nothing to do
    const done = sim.world.phase === 'play' ? saves.put(AUTO, saveSim(sim)) : saves.remove(AUTO);
    done.catch(() => {});
  });
}
