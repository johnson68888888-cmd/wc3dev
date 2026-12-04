// Boss demo entry: builds the arena, then runs director, effects, camera and post every frame.
import './ground.ts';
import './props.ts';
import { perfHud } from '@wc3dev/devtools';
import { warmUp } from '@wc3dev/render';
import type * as THREE from 'three/webgpu';
import { stepCam } from './cam.ts';
import { rig, stepDemo } from './demo.ts';
import { stepFx } from './fx.ts';
import { mountHud, stats } from './hud.tsx';
import { lightsFollow, post, renderer, scale, scene } from './stage.ts';
import { stepTorches } from './torches.ts';
import { GU } from './uniforms.ts';

function countTris(o: THREE.Object3D): number {
  let n = 0;
  o.traverse((m) => {
    const mesh = m as THREE.Mesh;
    if (!mesh.isMesh) return;
    const g = mesh.geometry;
    const k = (m as THREE.InstancedMesh).isInstancedMesh ? (m as THREE.InstancedMesh).count : 1;
    n += ((g.index ? g.index.count : g.attributes.position.count) / 3) * k;
  });
  return n;
}
const wan = (n: number): string => `${(n / 10000).toFixed(1)} 万`;
const bossTris = wan(countTris(rig.root));
const sceneTris = wan(countTris(scene));

mountHud(document.getElementById('hud') as HTMLElement);
const F = { time: 0, last: performance.now() / 1000, n: 0, acc: 0 };
const perf = perfHud(renderer);

function frame(): void {
  const now = performance.now() / 1000;
  const real = now - F.last;
  const ms = real * 1000;
  const dt = Math.min(0.05, real);
  F.last = now;
  scale.frame(ms);
  F.time += dt;
  GU.uTime.value = F.time;
  stepDemo(dt);
  stepFx(dt, F.time);
  stepTorches(dt, F.time);
  stepCam(dt, F.time, rig.root.position, rig.root.rotation.y);
  lightsFollow(rig.root.position);
  post.render();
  perf?.frame(ms);
  F.n++;
  // real time, not the clamped step: slow frames must still refresh the FPS readout
  F.acc += real;
  if (F.acc > 0.5) {
    stats.value = `尸王模型 ${bossTris}面\n全场景 ${sceneTris}面 · ${Math.round(F.n / F.acc)} FPS`;
    F.n = 0;
    F.acc = 0;
  }
  if (!window.__bossReady) ready();
}
function ready(): void {
  window.__bossReady = true;
  const l = document.getElementById('loading') as HTMLElement;
  l.style.opacity = '0';
  setTimeout(() => {
    l.hidden = true;
  }, 900);
}
// compile every pipeline (slam debris, shock rings, flames, shadows) now, not on the first slam
warmUp(scene, () => post.render());
renderer.setAnimationLoop(frame);
// debugging handle (console / Playwright): __dbg.scene, __dbg.renderer
Object.assign(window, { __dbg: { scene, renderer, rig } });
