// Boss demo entry: builds the arena, then runs director, effects, camera and post every frame.
import './style.css';
import './errors.ts';
import './ground.ts';
import './props.ts';
import { perfHud } from '@wc3dev/devtools';
import { triCount } from '@wc3dev/procgeo';
import { runFrames, warmUp } from '@wc3dev/render';
import { stepCam } from './cam.ts';
import { rig, stepDemo } from './demo.ts';
import { stepFx } from './fx.ts';
import { mountHud, stats } from './hud.tsx';
import { lightsFollow, loading, post, renderer, scale, scene } from './stage.ts';
import { stepTorches } from './torches.ts';
import { GU } from './uniforms.ts';

const wan = (n: number): string => `${(n / 10000).toFixed(1)} 万`;
const bossTris = wan(triCount(rig.root));
const sceneTris = wan(triCount(scene));

mountHud(document.getElementById('hud') as HTMLElement);
const F = { time: 0, n: 0, acc: 0 };

function frame(dt: number, ms: number): void {
  F.time += dt;
  GU.uTime.value = F.time;
  stepDemo(dt);
  stepFx(dt, F.time);
  stepTorches(dt, F.time);
  stepCam(dt, F.time, rig.root.position, rig.root.rotation.y);
  lightsFollow(rig.root.position);
  post.render();
  F.n++;
  // real time, not the clamped step: slow frames must still refresh the FPS readout
  F.acc += ms / 1000;
  if (F.acc > 0.5) {
    stats.value = `尸王模型 ${bossTris}面\n全场景 ${sceneTris}面 · ${Math.round(F.n / F.acc)} FPS`;
    F.n = 0;
    F.acc = 0;
  }
}
// compile every pipeline (slam debris, shock rings, flames, shadows) now, not on the first slam
warmUp(scene, () => post.renderAll());
runFrames(renderer, frame, { maxDt: 0.05, scale, perf: perfHud(renderer), loading });
// debugging handle (console / Playwright): __dbg.scene, __dbg.renderer
Object.assign(window, { __dbg: { scene, renderer, rig } });
