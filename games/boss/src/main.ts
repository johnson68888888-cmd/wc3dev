// Boss demo entry: builds the arena, then runs director, effects, camera and post every frame.
import './ground.ts';
import './props.ts';
import { perfHud } from '@wc3dev/devtools';
import { fadeOut, runFrames, warmUp } from '@wc3dev/render';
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
function ready(): void {
  window.__bossReady = true;
  fadeOut(document.getElementById('loading'));
}
// compile every pipeline (slam debris, shock rings, flames, shadows) now, not on the first slam
warmUp(scene, () => post.render());
runFrames(renderer, frame, { maxDt: 0.05, scale, perf: perfHud(renderer), first: ready });
// debugging handle (console / Playwright): __dbg.scene, __dbg.renderer
Object.assign(window, { __dbg: { scene, renderer, rig } });
